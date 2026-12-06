// Visão geral do administrador: números, funil, semanas, alertas e atividade recente.
// Das simulações usa só a data e o dono: o conteúdo é de cada usuário.
import { rotuloEvento, type CompradorSemConta, type EventoBase, type SimulacaoBase, type UsuarioAdmin } from "./admin-usuarios";

const DIA = 86400000;

export type Semana = { inicio: string; rotulo: string; contas: number; simulacoes: number };
export type EtapaFunil = { rotulo: string; valor: number; ajuda: string };
export type Alerta = { tipo: "sem_conta" | "parado" | "sem_compra" | "reembolso"; titulo: string; detalhe: string; quantidade: number; link: "/admin/compradores" | "/admin/usuarios" };
export type Atividade = { quando: string; titulo: string; quem: string; tipo: "conta" | "hotmart" | "simulacao"; userId: string | null };

export type Painel = {
  numeros: { usuarios: number; comCompra: number; ativos7: number; novos30: number; simulacoes: number; simulacoes30: number };
  funil: EtapaFunil[];
  semanas: Semana[];
  alertas: Alerta[];
  atividade: Atividade[];
};

// Segunda-feira 00:00 (horário de Brasília, UTC-3) da semana da data.
function inicioDaSemana(ms: number) {
  const brasilia = ms - 3 * 3600000;
  const dia = Math.floor(brasilia / DIA);
  const diaDaSemana = (new Date(dia * DIA).getUTCDay() + 6) % 7; // 0 = segunda
  return (dia - diaDaSemana) * DIA + 3 * 3600000;
}

export function montarPainel(base: { usuarios: UsuarioAdmin[]; semConta: CompradorSemConta[]; eventos: EventoBase[]; simulacoes: SimulacaoBase[]; agora: number; semanas?: number; temCompras?: boolean }): Painel {
  const { usuarios, semConta, eventos, simulacoes, agora } = base;
  const desde = (dias: number) => agora - dias * DIA;
  const ms = (iso: string | null) => (iso ? new Date(iso).getTime() : 0);
  const clientes = usuarios.filter((u) => !u.admin);
  const admins = new Set(usuarios.filter((u) => u.admin).map((u) => u.id));
  // O admin testa o app: suas contas e simulações ficam fora dos números.
  const simulacoesClientes = simulacoes.filter((s) => !admins.has(s.user_id));

  const comCompra = clientes.filter((u) => u.situacao === "compra" || u.situacao === "desativado");
  const compraramSemConta = semConta.filter((c) => c.liberado);

  // Sem os dados da Hotmart (ambiente local), situação de compra, funil e alertas de compra seriam falsos.
  const temCompras = base.temCompras ?? true;
  const funil: EtapaFunil[] = !temCompras ? [] : [
    { rotulo: "Compraram", valor: comCompra.length + compraramSemConta.length, ajuda: "Compras liberadas na Hotmart, com ou sem conta" },
    { rotulo: "Criaram a conta", valor: comCompra.length, ajuda: "Compradores com conta no app" },
    { rotulo: "Entraram no app", valor: comCompra.filter((u) => u.ultimoAcesso).length, ajuda: "Fizeram login pelo menos uma vez" },
    { rotulo: "Fizeram uma simulação", valor: comCompra.filter((u) => u.simulacoes > 0).length, ajuda: "Salvaram pelo menos uma simulação" },
  ];

  const n = base.semanas ?? 12;
  const primeira = inicioDaSemana(agora) - (n - 1) * 7 * DIA;
  const semanas: Semana[] = Array.from({ length: n }, (_, i) => {
    const inicio = primeira + i * 7 * DIA;
    const d = new Date(inicio - 3 * 3600000);
    return { inicio: new Date(inicio).toISOString(), rotulo: `${String(d.getUTCDate()).padStart(2, "0")}/${String(d.getUTCMonth() + 1).padStart(2, "0")}`, contas: 0, simulacoes: 0 };
  });
  const semanaDe = (iso: string) => {
    const i = Math.floor((ms(iso) - primeira) / (7 * DIA));
    return i >= 0 && i < n ? semanas[i] : undefined;
  };
  for (const u of clientes) {
    const s = semanaDe(u.criadoEm);
    if (s) s.contas++;
  }
  for (const sim of simulacoesClientes) {
    const s = semanaDe(sim.created_at);
    if (s) s.simulacoes++;
  }

  const parados = comCompra.filter((u) => u.ativo && (!u.ultimoAcesso || ms(u.ultimoAcesso) < desde(30)));
  const semCompra = clientes.filter((u) => u.situacao === "sem_compra");
  const devolucoes = eventos.filter((e) => (e.evento === "PURCHASE_REFUNDED" || e.evento === "PURCHASE_CHARGEBACK") && ms(e.criado_em) >= desde(30));
  const alertas: Alerta[] = [];
  if (temCompras && compraramSemConta.length)
    alertas.push({ tipo: "sem_conta", titulo: "Compraram e não criaram a conta", detalhe: "Chame no WhatsApp: podem ter usado outro e-mail ou não acharam o link.", quantidade: compraramSemConta.length, link: "/admin/compradores" });
  if (temCompras && parados.length)
    alertas.push({ tipo: "parado", titulo: "Compraram e não usam há 30 dias", detalhe: "Nunca entraram ou não voltam há mais de um mês: risco de reembolso.", quantidade: parados.length, link: "/admin/usuarios" });
  if (temCompras && semCompra.length)
    alertas.push({ tipo: "sem_compra", titulo: "Contas sem compra", detalhe: "Criaram a conta com um e-mail sem compra: confira se compraram com outro e-mail.", quantidade: semCompra.length, link: "/admin/usuarios" });
  if (devolucoes.length)
    alertas.push({ tipo: "reembolso", titulo: "Reembolsos e chargebacks em 30 dias", detalhe: "Acesso já bloqueado automaticamente.", quantidade: devolucoes.length, link: "/admin/usuarios" });

  const porEmail = new Map(usuarios.map((u) => [u.email.toLowerCase(), u]));
  const porId = new Map(usuarios.map((u) => [u.id, u]));
  const nomeDe = (u: UsuarioAdmin | undefined, reserva: string) => u?.nome || u?.email || reserva;
  const atividade: Atividade[] = [
    ...clientes.map((u): Atividade => ({ quando: u.criadoEm, titulo: "Criou a conta", quem: nomeDe(u, ""), tipo: "conta", userId: u.id })),
    ...eventos.map((e): Atividade => {
      const u = porEmail.get(e.email.toLowerCase());
      return { quando: e.criado_em, titulo: rotuloEvento(e.evento), quem: nomeDe(u, e.nome || e.email), tipo: "hotmart", userId: u?.id ?? null };
    }),
    ...simulacoesClientes.map((s): Atividade => ({ quando: s.created_at, titulo: "Criou uma simulação", quem: nomeDe(porId.get(s.user_id), "Usuário"), tipo: "simulacao", userId: s.user_id })),
  ]
    .filter((a) => !(a.userId && porId.get(a.userId)?.admin))
    .sort((a, b) => b.quando.localeCompare(a.quando))
    .slice(0, 12);

  return {
    numeros: {
      usuarios: clientes.length,
      comCompra: comCompra.filter((u) => u.situacao === "compra").length,
      ativos7: clientes.filter((u) => ms(u.ultimoAcesso) >= desde(7)).length,
      novos30: clientes.filter((u) => ms(u.criadoEm) >= desde(30)).length,
      simulacoes: simulacoesClientes.length,
      simulacoes30: simulacoesClientes.filter((s) => ms(s.created_at) >= desde(30)).length,
    },
    funil,
    semanas,
    alertas,
    atividade,
  };
}
