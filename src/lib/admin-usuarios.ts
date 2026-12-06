// Painel do administrador: junta perfil, papel, compra na Hotmart, dados do login e simulações de cada usuário.
// Funções puras, usadas pelas funções do servidor (admin.functions.ts) e pelas telas.

export type Situacao = "admin" | "compra" | "desativado" | "reembolso" | "chargeback" | "manual" | "sem_compra";

export const SITUACAO: Record<Situacao, { rotulo: string; ajuda: string; tom: "primary" | "secondary" | "destructive" | "muted" }> = {
  admin: { rotulo: "Admin", ajuda: "Acesso de administrador", tom: "secondary" },
  compra: { rotulo: "Comprou", ajuda: "Liberado pela compra na Hotmart", tom: "primary" },
  desativado: { rotulo: "Comprou, desativado", ajuda: "Tem compra válida, mas o acesso foi desligado à mão", tom: "destructive" },
  reembolso: { rotulo: "Reembolso", ajuda: "Bloqueado por reembolso na Hotmart", tom: "destructive" },
  chargeback: { rotulo: "Chargeback", ajuda: "Bloqueado por chargeback na Hotmart", tom: "destructive" },
  manual: { rotulo: "Liberado à mão", ajuda: "Ativo sem compra registrada (testador ou cortesia)", tom: "secondary" },
  sem_compra: { rotulo: "Sem compra", ajuda: "Criou a conta, mas não há compra com este e-mail", tom: "muted" },
};

export type PerfilBase = { id: string; nome: string; email: string; ativo: boolean; created_at: string };
export type CompradorBase = { email: string; liberado: boolean; transacao: string | null; ultimo_evento: string | null; updated_at: string };
export type EventoBase = { email: string; evento: string; transacao: string | null; nome: string | null; telefone: string | null; criado_em: string };
export type LoginBase = {
  id: string;
  last_sign_in_at?: string | null | undefined;
  email_confirmed_at?: string | null | undefined;
  user_metadata?: Record<string, unknown> | undefined;
};
export type SimulacaoBase = { id: string; user_id: string; created_at: string; updated_at: string };

export type UsuarioAdmin = {
  id: string;
  nome: string;
  email: string;
  ativo: boolean;
  admin: boolean;
  situacao: Situacao;
  criadoEm: string;
  ultimoAcesso: string | null;
  emailConfirmadoEm: string | null;
  telefone: string | null;
  registro: string | null;
  empresa: string | null;
  simulacoes: number;
  ultimaSimulacao: string | null;
  ultimoEvento: string | null;
};

export type CompradorSemConta = {
  email: string;
  nome: string | null;
  telefone: string | null;
  liberado: boolean;
  ultimoEvento: string | null;
  atualizadoEm: string;
};

const EVENTO_ROTULO: Record<string, string> = {
  PURCHASE_APPROVED: "Compra aprovada",
  PURCHASE_COMPLETE: "Compra concluída (fim da garantia)",
  PURCHASE_REFUNDED: "Reembolso",
  PURCHASE_CHARGEBACK: "Chargeback",
  PURCHASE_CANCELED: "Compra cancelada",
  PURCHASE_PROTEST: "Pedido de reembolso",
  PURCHASE_DELAYED: "Pagamento atrasado",
  PURCHASE_EXPIRED: "Compra expirada",
  PURCHASE_BILLET_PRINTED: "Boleto ou Pix gerado",
  PURCHASE_OUT_OF_SHOPPING_CART: "Abandonou o carrinho",
};

export const rotuloEvento = (evento: string | null) => (evento ? EVENTO_ROTULO[evento] ?? evento : "");

const texto = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);

export function situacaoDe(perfil: Pick<PerfilBase, "ativo">, admin: boolean, comprador: CompradorBase | undefined): Situacao {
  if (admin) return "admin";
  if (comprador?.liberado) return perfil.ativo ? "compra" : "desativado";
  if (comprador) return comprador.ultimo_evento === "PURCHASE_CHARGEBACK" ? "chargeback" : "reembolso";
  return perfil.ativo ? "manual" : "sem_compra";
}

// Link do WhatsApp: aceita o número com ou sem DDI, máscara ou espaços; sem DDI, assume o Brasil (55).
export function linkWhatsApp(telefone: string | null | undefined): string | null {
  const digitos = (telefone ?? "").replace(/\D/g, "").replace(/^0+/, "");
  if (digitos.length === 10 || digitos.length === 11) return `https://wa.me/55${digitos}`;
  if (digitos.length >= 12 && digitos.length <= 15) return `https://wa.me/${digitos}`;
  return null;
}

// Eventos mais recentes primeiro, agrupados por e-mail (minúsculo).
function eventosPorEmail(eventos: EventoBase[]) {
  const mapa = new Map<string, EventoBase[]>();
  for (const e of [...eventos].sort((a, b) => b.criado_em.localeCompare(a.criado_em))) {
    const chave = e.email.toLowerCase();
    mapa.set(chave, [...(mapa.get(chave) ?? []), e]);
  }
  return mapa;
}

const telefoneDosEventos = (lista: EventoBase[] | undefined) => lista?.find((e) => texto(e.telefone))?.telefone?.trim() ?? null;
const nomeDosEventos = (lista: EventoBase[] | undefined) => lista?.find((e) => texto(e.nome))?.nome?.trim() ?? null;

export function montarUsuarios(base: {
  perfis: PerfilBase[];
  admins: Set<string>;
  compradores: CompradorBase[];
  eventos: EventoBase[];
  logins: LoginBase[];
  simulacoes: SimulacaoBase[];
}): { usuarios: UsuarioAdmin[]; semConta: CompradorSemConta[] } {
  const compradores = new Map(base.compradores.map((c) => [c.email.toLowerCase(), c]));
  const logins = new Map(base.logins.map((l) => [l.id, l]));
  const eventos = eventosPorEmail(base.eventos);
  const sims = new Map<string, { total: number; ultima: string | null }>();
  for (const s of base.simulacoes) {
    const atual = sims.get(s.user_id) ?? { total: 0, ultima: null };
    const quando = s.updated_at > s.created_at ? s.updated_at : s.created_at;
    sims.set(s.user_id, { total: atual.total + 1, ultima: !atual.ultima || quando > atual.ultima ? quando : atual.ultima });
  }

  const usuarios = base.perfis.map((p): UsuarioAdmin => {
    const email = p.email.toLowerCase();
    const comprador = compradores.get(email);
    const login = logins.get(p.id);
    const meta = login?.user_metadata ?? {};
    const doEmail = eventos.get(email);
    const admin = base.admins.has(p.id);
    return {
      id: p.id,
      nome: p.nome || nomeDosEventos(doEmail) || "",
      email: p.email,
      ativo: p.ativo,
      admin,
      situacao: situacaoDe(p, admin, comprador),
      criadoEm: p.created_at,
      ultimoAcesso: login?.last_sign_in_at ?? null,
      emailConfirmadoEm: login?.email_confirmed_at ?? null,
      // O telefone do perfil (o construtor digita) vale mais que o da compra.
      telefone: texto(meta["telefone"]) ?? telefoneDosEventos(doEmail),
      registro: texto(meta["registro"]),
      empresa: texto(meta["razaoSocial"]),
      simulacoes: sims.get(p.id)?.total ?? 0,
      ultimaSimulacao: sims.get(p.id)?.ultima ?? null,
      ultimoEvento: comprador?.ultimo_evento ?? doEmail?.[0]?.evento ?? null,
    };
  });

  const comConta = new Set(base.perfis.map((p) => p.email.toLowerCase()));
  const semConta = new Map<string, CompradorSemConta>();
  for (const c of base.compradores) {
    const email = c.email.toLowerCase();
    if (comConta.has(email)) continue;
    const lista = eventos.get(email);
    semConta.set(email, { email, nome: nomeDosEventos(lista), telefone: telefoneDosEventos(lista), liberado: c.liberado, ultimoEvento: c.ultimo_evento, atualizadoEm: c.updated_at });
  }
  // Quem só gerou boleto ou abandonou o carrinho também aparece: são contatos de venda.
  for (const [email, lista] of eventos) {
    if (comConta.has(email) || semConta.has(email)) continue;
    const ultimo = lista[0]!;
    semConta.set(email, { email, nome: nomeDosEventos(lista), telefone: telefoneDosEventos(lista), liberado: false, ultimoEvento: ultimo.evento, atualizadoEm: ultimo.criado_em });
  }

  return {
    usuarios: usuarios.sort((a, b) => b.criadoEm.localeCompare(a.criadoEm)),
    semConta: [...semConta.values()].sort((a, b) => b.atualizadoEm.localeCompare(a.atualizadoEm)),
  };
}

export type MarcoLinha = { quando: string; titulo: string; detalhe?: string; tipo: "conta" | "hotmart" | "simulacao" };

export function linhaDoTempo(dados: {
  usuario: Pick<UsuarioAdmin, "criadoEm" | "emailConfirmadoEm" | "ultimoAcesso">;
  eventos: EventoBase[];
  comprador: CompradorBase | null;
  simulacoes: { created_at: string; updated_at: string }[];
}): MarcoLinha[] {
  const marcos: MarcoLinha[] = [{ quando: dados.usuario.criadoEm, titulo: "Criou a conta", tipo: "conta" }];
  if (dados.usuario.emailConfirmadoEm) marcos.push({ quando: dados.usuario.emailConfirmadoEm, titulo: "Confirmou o e-mail", tipo: "conta" });
  if (dados.usuario.ultimoAcesso) marcos.push({ quando: dados.usuario.ultimoAcesso, titulo: "Último acesso", tipo: "conta" });
  for (const e of dados.eventos) {
    marcos.push({ quando: e.criado_em, titulo: rotuloEvento(e.evento), tipo: "hotmart", ...(e.transacao ? { detalhe: `Transação ${e.transacao}` } : {}) });
  }
  // Compras anteriores ao histórico: só o último aviso, na data em que chegou.
  if (!dados.eventos.length && dados.comprador?.ultimo_evento) {
    marcos.push({ quando: dados.comprador.updated_at, titulo: rotuloEvento(dados.comprador.ultimo_evento), tipo: "hotmart", detalhe: "Último aviso da Hotmart (antes do histórico)" });
  }
  for (const s of dados.simulacoes) {
    // Só a data: o conteúdo (e o nome, que costuma ser o do cliente) é do usuário.
    marcos.push({ quando: s.created_at, titulo: "Criou uma simulação", tipo: "simulacao" });
    if (s.updated_at.slice(0, 16) !== s.created_at.slice(0, 16)) marcos.push({ quando: s.updated_at, titulo: "Alterou uma simulação", tipo: "simulacao" });
  }
  return marcos.sort((a, b) => b.quando.localeCompare(a.quando));
}

const data = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("pt-BR") : "");
const celula = (v: string | number) => {
  const s = String(v);
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

// CSV para Excel em português: separador ";" e BOM para os acentos.
export function csvUsuarios(usuarios: UsuarioAdmin[]): string {
  const cab = ["Nome", "E-mail", "WhatsApp", "Situação", "Ativo", "Simulações", "Cadastro", "Último acesso", "Empresa", "Registro"];
  const linhas = usuarios.map((u) => [u.nome, u.email, u.telefone ?? "", SITUACAO[u.situacao].rotulo, u.ativo ? "sim" : "não", u.simulacoes, data(u.criadoEm), data(u.ultimoAcesso), u.empresa ?? "", u.registro ?? ""]);
  return "﻿" + [cab, ...linhas].map((l) => l.map(celula).join(";")).join("\r\n");
}

export function csvCompradores(lista: CompradorSemConta[]): string {
  const cab = ["Nome", "E-mail", "WhatsApp", "Último aviso", "Acesso liberado", "Data"];
  const linhas = lista.map((c) => [c.nome ?? "", c.email, c.telefone ?? "", rotuloEvento(c.ultimoEvento), c.liberado ? "sim" : "não", data(c.atualizadoEm)]);
  return "﻿" + [cab, ...linhas].map((l) => l.map(celula).join(";")).join("\r\n");
}

export function semAcento(s: string) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}
