import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { decidirAcesso, EVENTOS_BLOQUEIAM, EVENTOS_LIBERAM } from "@/lib/acesso";

// Aviso da Hotmart (Webhook 2.0). Não grava nem registra o corpo do aviso, que traz dados pessoais.
// Segredos do servidor: HOTMART_HOTTOK (código de segurança da Hotmart) e HOTMART_PRODUTO_ID.

const avisoSchema = z.object({
  event: z.string().max(80),
  data: z
    .object({
      buyer: z.object({ email: z.string().trim().email().max(255) }).partial().optional(),
      purchase: z.object({ transaction: z.union([z.string().max(120), z.number()]) }).partial().optional(),
      product: z.object({ id: z.union([z.string().max(60), z.number()]) }).partial().optional(),
    })
    .optional(),
});

function iguaisSeguro(a: string, b: string) {
  const ea = new TextEncoder().encode(a);
  const eb = new TextEncoder().encode(b);
  let diff = ea.length ^ eb.length;
  const n = Math.max(ea.length, eb.length);
  for (let i = 0; i < n; i++) diff |= (ea[i] ?? 0) ^ (eb[i] ?? 0);
  return diff === 0;
}

const resposta = (texto: string, status = 200) => new Response(texto, { status });

export async function receberAviso(request: Request) {
  // Espaços e quebras de linha invisíveis entram fácil ao colar o código no Lovable.
  const segredo = (process.env["HOTMART_HOTTOK"] ?? "").trim();
  const produtoEsperado = (process.env["HOTMART_PRODUTO_ID"] ?? "").trim();
  // Sem configuração, responde erro para a Hotmart mostrar a falha e tentar de novo.
  if (!segredo || !produtoEsperado) return resposta("Aviso não configurado", 500);
  const recebido = (request.headers.get("x-hotmart-hottok") ?? "").trim();
  if (!recebido || !iguaisSeguro(recebido, segredo)) return resposta("Unauthorized", 401);

  let corpo: unknown;
  try {
    corpo = await request.json();
  } catch {
    return resposta("Bad Request", 400);
  }
  const aviso = avisoSchema.safeParse(corpo);
  if (!aviso.success) return resposta("Bad Request", 400);

  const evento = aviso.data.event;
  const produto = aviso.data.data?.product?.id;
  if (produto === undefined || String(produto).trim() !== produtoEsperado) return resposta("ok");
  if (!EVENTOS_LIBERAM.has(evento) && !EVENTOS_BLOQUEIAM.has(evento)) return resposta("ok");

  const email = aviso.data.data?.buyer?.email?.toLowerCase();
  if (!email) return resposta("Bad Request", 400);
  const bruto = aviso.data.data?.purchase?.transaction;
  const transacao = bruto === undefined ? null : String(bruto);

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const falha = (onde: string, codigo?: string) => {
    console.error(`hotmart-webhook: falha ao ${onde}`, codigo);
    return resposta("Erro", 500);
  };

  const { data: atual, error: erroLeitura } = await supabaseAdmin.from("compradores").select("liberado, transacao").eq("email", email).maybeSingle();
  if (erroLeitura) return falha("ler comprador", erroLeitura.code);
  const liberado = decidirAcesso(atual, evento, transacao);
  if (liberado === null) return resposta("ok");

  // Idempotente: o mesmo aviso pode chegar várias vezes sem duplicar.
  const { error: erroComprador } = await supabaseAdmin
    .from("compradores")
    .upsert({ email, liberado, transacao, ultimo_evento: evento, updated_at: new Date().toISOString() }, { onConflict: "email" });
  if (erroComprador) return falha("gravar comprador", erroComprador.code);

  // Quem já tem conta é liberado ou bloqueado na hora; quem ainda não tem é decidido no cadastro.
  const { data: perfil, error: erroPerfil } = await supabaseAdmin.from("profiles").select("id").eq("email", email).maybeSingle();
  if (erroPerfil) return falha("ler perfil", erroPerfil.code);
  if (!perfil) return resposta("ok");
  if (!liberado) {
    const { data: papeis, error: erroPapel } = await supabaseAdmin.from("user_roles").select("role").eq("user_id", perfil.id);
    if (erroPapel) return falha("ler papel", erroPapel.code);
    if (papeis?.some((x) => x.role === "admin")) return resposta("ok");
  }
  const { error: erroAcesso } = await supabaseAdmin.from("profiles").update({ ativo: liberado }).eq("id", perfil.id);
  if (erroAcesso) return falha("atualizar acesso", erroAcesso.code);
  return resposta("ok");
}

const metodoNaoPermitido = () => new Response("Method Not Allowed", { status: 405, headers: { Allow: "POST" } });

export const Route = createFileRoute("/api/public/hotmart-webhook")({
  server: {
    handlers: {
      GET: metodoNaoPermitido,
      PUT: metodoNaoPermitido,
      PATCH: metodoNaoPermitido,
      DELETE: metodoNaoPermitido,
      POST: ({ request }) => receberAviso(request),
    },
  },
});
