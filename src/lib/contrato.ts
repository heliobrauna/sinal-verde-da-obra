import type { Tables } from "@/integrations/supabase/types";

// Contrato de construção entre quem financia (cliente que vai morar ou investidor) e o construtor, preenchido com a
// simulação. O pagamento segue as liberações mensais da PCI: o construtor recebe sempre o mês seguinte adiantado,
// para nunca financiar a obra, e a remuneração dele vem diluída em cada parcela na mesma proporção.

export type ModalidadeContrato = "global" | "administracao";

export type DadosContrato = {
  modalidade: ModalidadeContrato;
  contratante: { nome: string; cpf: string; rg: string; estadoCivil: string; profissao: string; endereco: string; conjuge: string };
  imovel: { endereco: string; matricula: string; cartorio: string; municipio: string };
  // Multa por mês de atraso injustificado na entrega, em % do preço (limitada a 10%).
  multaAtraso: number;
  garantiaAcabamentoMeses: number;
  foro: string;
  // Parte do preço retida até o habite-se e a averbação (empreitada global).
  retencao: number;
  aprovadoEm: string;
};

// Dados do construtor ficam no perfil (metadados da conta), como o WhatsApp e o registro.
export type DadosConstrutor = { nome: string; documento: string; endereco: string; registro: string };

export const CONTRATO_PADRAO: Omit<DadosContrato, "aprovadoEm"> = {
  modalidade: "global",
  contratante: { nome: "", cpf: "", rg: "", estadoCivil: "", profissao: "", endereco: "", conjuge: "" },
  imovel: { endereco: "", matricula: "", cartorio: "", municipio: "" },
  multaAtraso: 0.5,
  garantiaAcabamentoMeses: 12,
  foro: "",
  retencao: 5,
};

type ResultadoContrato = {
  custoConstrucao?: number;
  extrasTotal?: number;
  areaPlanejada?: number;
  areaViavelMinima?: number;
  remuneracaoDetalhe?: { margem: number; administracao: number; projetos: number; honorarios: number };
  financiamentoConstrucao?: number;
  fgtsNaEntrada?: number;
  fgtsNoLote?: number;
  dinheiroEntradaNaObra?: number;
  entradaDepositada?: boolean;
  liberacoesMensais?: { mes: number; percentual: number }[];
  cronograma?: { nome: string; percentual: number }[];
  despesas?: { categoria: string; nome: string; valor: number }[];
  temInvestidor?: boolean;
  participacaoInvestidor?: number;
  contrato?: DadosContrato;
};

export type ParcelaContrato = { quando: string; percentual: number; valor: number; banco: number; fgts: number; proprio: number };

export type ContratoData = {
  modalidade: ModalidadeContrato;
  vender: boolean;
  dados: DadosContrato;
  construtor: DadosConstrutor;
  uf: string;
  padrao: string;
  area: number;
  itensInclusos: string[];
  // Custo da obra (construção + extras) e remuneração do construtor (lucro previsto e serviços).
  custoObra: number;
  remuneracao: number;
  preco: number;
  // Fração de cada parcela que é remuneração (global) ou taxa sobre o custo (administração).
  parteRemuneracao: number;
  taxaAdministracao: number;
  prazoMeses: number;
  financiamento: number;
  usaFgts: boolean;
  parcelas: ParcelaContrato[];
  // Administração: taxa paga a cada medição, na proporção liberada.
  parcelasTaxa: { quando: string; percentual: number; valor: number }[];
  retencaoValor: number;
  // Maior adiantamento de recursos próprios além da entrada, que volta com as liberações seguintes.
  caixaExtra: number;
  etapas: { nome: string; percentual: number; valor: number }[];
  despesasContratante: string[];
  participacaoConstrutor: number;
};

const centavos = (valor: number) => Math.round(valor * 100);

// No contrato (dirigido ao cliente, não ao banco) o padrão de acabamento leva nomes de maior percepção de valor.
export const PADRAO_CONTRATO: Record<string, string> = { baixo: "Prata", normal: "Ouro", alto: "Diamante" };

// Pagamento adiantado de um mês: no início paga-se o 1º mês, em cada medição k o mês k + 1. A retenção sai
// das últimas parcelas e é paga na última medição, com o habite-se e a averbação. Em centavos, somando o preço.
export function parcelasAdiantadas(preco: number, percentuais: number[], retencaoPct: number) {
  const n = percentuais.length;
  const total = centavos(preco);
  if (n === 0) return [total];
  const soma = percentuais.reduce((s, p) => s + p, 0) || 1;
  const valores = percentuais.map((p) => Math.round((total * p) / soma));
  valores[n - 1] = (valores[n - 1] ?? 0) + total - valores.reduce((s, v) => s + v, 0);
  valores.push(0);
  let reter = Math.min(Math.round((total * Math.max(retencaoPct, 0)) / 100), total);
  for (let k = n - 1; k >= 0 && reter > 0; k--) {
    const tira = Math.min(valores[k] ?? 0, reter);
    valores[k] = (valores[k] ?? 0) - tira;
    valores[n] = (valores[n] ?? 0) + tira;
    reter -= tira;
  }
  return valores.map((v) => v / 100);
}

export function podeGerarContrato(item: Tables<"simulacoes">) {
  const r = item.resultado as unknown as ResultadoContrato;
  if (item.objetivo === "vender" && !r.temInvestidor) return false;
  return r.dinheiroEntradaNaObra !== undefined && (r.liberacoesMensais?.length ?? 0) > 0 && r.custoConstrucao !== undefined;
}

export function dadosContratoSalvos(item: Tables<"simulacoes">) {
  return (item.resultado as unknown as ResultadoContrato).contrato ?? null;
}

export function montarContrato(item: Tables<"simulacoes">, dados: DadosContrato, construtor: DadosConstrutor): ContratoData | null {
  if (!podeGerarContrato(item)) return null;
  const r = item.resultado as unknown as ResultadoContrato;
  const vender = item.objetivo === "vender";
  const detalhe = r.remuneracaoDetalhe ?? { margem: 0, administracao: 0, projetos: 0, honorarios: 0 };
  // Para vender, o lucro vem da venda (cascata) e não entra no preço da obra; ficam os serviços do construtor.
  const remuneracao = (vender ? 0 : detalhe.margem) + detalhe.administracao + detalhe.projetos + detalhe.honorarios;
  const custoObra = (r.custoConstrucao ?? 0) + (r.extrasTotal ?? 0);
  const preco = custoObra + remuneracao;
  const liberacoes = r.liberacoesMensais ?? [];
  const percentuais = liberacoes.map((x) => Math.max(x.percentual, 0));
  const soma = percentuais.reduce((s, p) => s + p, 0) || 1;
  const financiamento = r.financiamentoConstrucao ?? 0;
  const fgtsObra = vender ? 0 : Math.max((r.fgtsNaEntrada ?? 0) - (r.fgtsNoLote ?? 0), 0);
  // Na medição k o banco libera o % do mês k e o FGTS restante sai na mesma proporção.
  const fontes = (k: number) => (k === 0 ? { banco: 0, fgts: 0 } : { banco: (financiamento * percentuais[k - 1]!) / soma, fgts: (fgtsObra * percentuais[k - 1]!) / soma });
  const quando = (k: number) => (k === 0 ? "Início, antes de executar o 1º mês" : k === liberacoes.length ? `Medição ${k}, com habite-se e averbação` : `Medição ${k}`);
  const global = dados.modalidade === "global";
  const base = global ? preco : custoObra;
  const valores = parcelasAdiantadas(base, percentuais, global ? dados.retencao : 0);
  const parcelas = valores
    .map((valor, k) => {
      const { banco, fgts } = fontes(k);
      return { quando: quando(k), percentual: base > 0 ? (valor / base) * 100 : 0, valor, banco, fgts, proprio: valor - banco - fgts };
    })
    .filter((p, k) => p.valor > 0.005 || p.banco > 0.005 || k === 0);
  // Taxa de administração: paga em cada medição, na proporção liberada (sem adiantamento).
  const parcelasTaxa = global
    ? []
    : percentuais.map((p, i) => ({ quando: quando(i + 1), percentual: (p / soma) * 100, valor: (remuneracao * p) / soma }));
  // Recursos próprios acumulados além do que o banco e o FGTS já liberaram, comparados com a entrada disponível.
  const entradaDisponivel = vender && !r.entradaDepositada ? 0 : r.dinheiroEntradaNaObra ?? 0;
  let acumulado = 0;
  let pico = 0;
  valores.forEach((valor, k) => {
    const { banco, fgts } = fontes(k);
    const taxa = global || k === 0 ? 0 : parcelasTaxa[k - 1]?.valor ?? 0;
    acumulado += valor + taxa - banco - fgts;
    pico = Math.max(pico, acumulado);
  });
  const etapas = (r.cronograma ?? []).map((e) => ({ nome: e.nome, percentual: e.percentual, valor: (custoObra * e.percentual) / 100 }));
  const despesasContratante = (r.despesas ?? []).filter((d) => d.categoria === "Durante a obra" && d.valor > 0.005).map((d) => d.nome);
  return {
    modalidade: dados.modalidade,
    vender,
    dados,
    construtor,
    uf: item.estado,
    padrao: PADRAO_CONTRATO[item.padrao_acabamento] ?? item.padrao_acabamento,
    area: r.areaPlanejada ?? r.areaViavelMinima ?? 0,
    itensInclusos: ((item.custos_extras as unknown as { descricao?: string; valor?: number }[] | null) ?? [])
      .filter((x) => (x.valor ?? 0) > 0.005 && (x.descricao ?? "").trim())
      .map((x) => (x.descricao ?? "").trim()),
    custoObra,
    remuneracao,
    preco,
    parteRemuneracao: preco > 0 ? remuneracao / preco : 0,
    taxaAdministracao: custoObra > 0 ? (remuneracao / custoObra) * 100 : 0,
    prazoMeses: liberacoes.length,
    financiamento,
    usaFgts: !vender && (r.fgtsNaEntrada ?? 0) > 0.005,
    parcelas,
    parcelasTaxa,
    retencaoValor: global ? valores[valores.length - 1] ?? 0 : 0,
    caixaExtra: Math.max(pico - entradaDisponivel, 0),
    etapas,
    despesasContratante,
    participacaoConstrutor: vender ? Math.max(100 - (r.participacaoInvestidor ?? 100), 0) : 0,
  };
}

// Valor por extenso em reais, para a cláusula de preço.
const UNIDADES = ["", "um", "dois", "três", "quatro", "cinco", "seis", "sete", "oito", "nove", "dez", "onze", "doze", "treze", "quatorze", "quinze", "dezesseis", "dezessete", "dezoito", "dezenove"];
const DEZENAS = ["", "", "vinte", "trinta", "quarenta", "cinquenta", "sessenta", "setenta", "oitenta", "noventa"];
const CENTENAS = ["", "cento", "duzentos", "trezentos", "quatrocentos", "quinhentos", "seiscentos", "setecentos", "oitocentos", "novecentos"];

function ate999(n: number): string {
  if (n === 0) return "";
  if (n === 100) return "cem";
  const c = Math.floor(n / 100);
  const resto = n % 100;
  const partes: string[] = [];
  if (c) partes.push(CENTENAS[c]!);
  if (resto < 20) {
    if (resto) partes.push(UNIDADES[resto]!);
  } else {
    const d = Math.floor(resto / 10);
    const u = resto % 10;
    partes.push(u ? `${DEZENAS[d]} e ${UNIDADES[u]}` : DEZENAS[d]!);
  }
  return partes.join(" e ");
}

function inteiroPorExtenso(n: number): string {
  if (n === 0) return "zero";
  const grupos: number[] = [];
  let x = n;
  while (x > 0) {
    grupos.push(x % 1000);
    x = Math.floor(x / 1000);
  }
  const nomes: [string, string][] = [["", ""], ["mil", "mil"], ["milhão", "milhões"], ["bilhão", "bilhões"]];
  const partes: { texto: string; valor: number }[] = [];
  for (let i = grupos.length - 1; i >= 0; i--) {
    const g = grupos[i]!;
    if (!g) continue;
    const [singular, plural] = nomes[i] ?? ["", ""];
    const numero = i === 1 && g === 1 ? "" : ate999(g);
    const escala = i === 0 ? "" : g === 1 ? singular : plural;
    partes.push({ texto: [numero, escala].filter(Boolean).join(" "), valor: g });
  }
  // "e" antes do último grupo quando ele é menor que 100 ou uma centena redonda.
  return partes
    .map((p, i) => (i > 0 && i === partes.length - 1 && (p.valor < 100 || p.valor % 100 === 0) ? `e ${p.texto}` : p.texto))
    .join(" ");
}

export function reaisPorExtenso(valor: number) {
  const total = Math.round(Math.max(valor, 0) * 100);
  const reais = Math.floor(total / 100);
  const cents = total % 100;
  const textoReais = reais > 0 ? `${inteiroPorExtenso(reais)}${reais % 1_000_000 === 0 && reais >= 1_000_000 ? " de" : ""} ${reais === 1 ? "real" : "reais"}` : "";
  const textoCentavos = cents > 0 ? `${inteiroPorExtenso(cents)} ${cents === 1 ? "centavo" : "centavos"}` : "";
  return [textoReais, textoCentavos].filter(Boolean).join(" e ") || "zero reais";
}
