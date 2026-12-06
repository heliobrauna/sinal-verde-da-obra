import { MessageCircle } from "lucide-react";
import { linkWhatsApp, SITUACAO, type Situacao } from "@/lib/admin-usuarios";
import { cn } from "@/lib/utils";

// Peças das telas do administrador.

const TOM = {
  primary: "border-primary/30 bg-primary/10 text-primary",
  secondary: "border-secondary/30 bg-secondary/10 text-secondary",
  destructive: "border-destructive/30 bg-destructive/10 text-destructive",
  muted: "border-border bg-muted text-muted-foreground",
} as const;

export function SeloSituacao({ situacao }: { situacao: Situacao }) {
  const s = SITUACAO[situacao];
  return (
    <span title={s.ajuda} className={cn("inline-block whitespace-nowrap rounded-md border px-2 py-0.5 text-xs font-medium", TOM[s.tom])}>
      {s.rotulo}
    </span>
  );
}

export function ContatoWhatsApp({ telefone, nome }: { telefone: string | null; nome?: string }) {
  if (!telefone) return <span className="text-muted-foreground">—</span>;
  const link = linkWhatsApp(telefone);
  if (!link) return <span>{telefone}</span>;
  const texto = nome ? `?text=${encodeURIComponent(`Olá, ${nome.split(" ")[0]}! Aqui é do Sinal Verde da Obra.`)}` : "";
  return (
    <a href={link + texto} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 whitespace-nowrap text-primary hover:underline">
      <MessageCircle className="size-4" />
      {telefone}
    </a>
  );
}

export const dataCurta = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("pt-BR") : "—");
export const dataHora = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—";

// Há quanto tempo, para o último acesso: "hoje", "há 3 dias", "há 2 meses".
export function haQuanto(iso: string | null) {
  if (!iso) return "nunca";
  const dias = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
  if (dias <= 0) return "hoje";
  if (dias === 1) return "ontem";
  if (dias < 30) return `há ${dias} dias`;
  const meses = Math.floor(dias / 30);
  return meses === 1 ? "há 1 mês" : meses < 12 ? `há ${meses} meses` : `há ${Math.floor(meses / 12)} ano(s)`;
}

export function baixarArquivo(nome: string, conteudo: string, tipo = "text/csv;charset=utf-8") {
  const url = URL.createObjectURL(new Blob([conteudo], { type: tipo }));
  const a = document.createElement("a");
  a.href = url;
  a.download = nome;
  a.click();
  URL.revokeObjectURL(url);
}

export function AvisoParcial({ texto }: { texto: string | null }) {
  if (!texto) return null;
  return <p className="mt-4 rounded-md border border-secondary/30 bg-secondary/10 px-3 py-2 text-sm text-secondary">Dados incompletos: {texto}</p>;
}
