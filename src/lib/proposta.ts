import type { PropostaData } from "@/components/app/PropostaCliente";
import type { ClientExpense } from "@/lib/finance";
import type { Tables } from "@/integrations/supabase/types";

// Remuneração e despesas do responsável entram em "Construção da casa": a proposta nunca as mostra à parte.
export const DESPESAS_DO_CONSTRUTOR = new Set(["honorarios-entrada", "honorarios-saldo", "administracao", "acompanhamento"]);

type ResultadoProposta = {
  areaViavel: number;
  areaViavelMinima?: number;
  areaViavelMaxima?: number;
  areaPlanejada?: number;
  custoConstrucao?: number;
  custoTotal?: number;
  custoComTerreno?: number;
  extrasTotal: number;
  despesas?: ClientExpense[];
  saldoRecursos?: number;
  lucroDesejado?: number;
  remuneracaoResponsavel?: number;
  remuneracaoDetalhe?: { margem: number; administracao: number; projetos: number; honorarios: number };
  credito?: number;
  valorOperacao?: number;
  saldoDevedor?: number;
  agioLote?: number;
  fgtsNoLote?: number;
  saldoLoteNaoCoberto?: number;
  quitacaoLote?: number;
  financiamentoConstrucao?: number;
  fgtsNaEntrada?: number;
  agioNaEntrada?: number;
  desembolsoProprio?: number;
  dinheiroEntrada?: number;
  complementoLote?: number;
  aporteParaAreaPlanejada?: number;
  desembolsoAntesContrato?: number;
  desembolsoAssinatura?: number;
  capitalGiro?: number;
  primeiraEtapa?: number;
  primeiraEtapaNome?: string;
  primeiraEtapaPercentual?: number;
  pagamentoAssinatura?: number;
  dinheiroEntradaNaObra?: number;
  jurosObra?: number;
  prazoExecucaoMeses?: number;
  liberacoesMensais?: { encargo: number }[];
  prestacaoInicial?: number;
  sistemaAmortizacao?: "PRICE" | "SAC";
  prazoFinanciamento?: number;
};

// Monta a proposta ao cliente (modo morar) a partir da simulação salva. Devolve null para venda ou
// para simulações salvas com uma versão anterior do cálculo, que precisam ser abertas e salvas de novo.
export function montarProposta(item: Tables<"simulacoes">): PropostaData | null {
  if (item.objetivo === "vender") return null;
  const r = item.resultado as unknown as ResultadoProposta;
  const custoComTerreno = r.custoComTerreno ?? (r.custoTotal !== undefined ? r.custoTotal + item.terreno_valor : undefined);
  if (r.prestacaoInicial === undefined || r.desembolsoProprio === undefined || r.financiamentoConstrucao === undefined || !custoComTerreno) return null;
  const areaMin = r.areaViavelMinima ?? r.areaViavel;
  const areaMax = r.areaViavelMaxima ?? r.areaViavel;
  const sobra = Math.max(r.saldoRecursos ?? 0, 0);
  const remuneracao = r.remuneracaoResponsavel ?? r.lucroDesejado ?? item.lucro_desejado ?? 0;
  // Serviços informados à parte aparecem discriminados; a margem (ou valor global) fica na construção.
  const detalhe = r.remuneracaoDetalhe;
  const servicos = detalhe
    ? ([
        ["Administração do processo", detalhe.administracao],
        ["Projetos", detalhe.projetos],
        ["Honorários técnicos", detalhe.honorarios],
      ] as const).filter(([, valor]) => valor > 0.005).map(([rotulo, valor]) => ({ rotulo, valor }))
    : [];
  const totalServicos = servicos.reduce((sum, x) => sum + x.valor, 0);
  const despesas = r.despesas ?? [];
  const despesasConstrutor = despesas.filter((x) => DESPESAS_DO_CONSTRUTOR.has(x.id)).reduce((sum, x) => sum + x.valor, 0);
  const liberacoes = r.liberacoesMensais ?? [];
  // Taxas pagas durante e no fim da obra (INSS, vistorias, averbação) saem da verba da obra, não do bolso.
  const taxasObra = despesas.filter((x) => x.categoria === "Durante a obra" && !DESPESAS_DO_CONSTRUTOR.has(x.id)).reduce((sum, x) => sum + x.valor, 0);
  // Linha do tempo: na assinatura só cartório, taxas e lote ao vendedor; a entrada em dinheiro é comprovada e
  // gasta na obra, primeiro na 1ª etapa (o que faltar é caixa que volta com a medição), depois aos poucos.
  // Registros de um cálculo anterior não têm a 1ª etapa: mantêm a entrada na assinatura.
  const temEtapa = r.primeiraEtapa !== undefined;
  const primeiraEtapa = r.primeiraEtapa ?? r.capitalGiro ?? 0;
  const entradaNaObra = r.dinheiroEntradaNaObra ?? 0;
  const entradaNaPrimeiraEtapa = temEtapa ? Math.max(primeiraEtapa - (r.capitalGiro ?? 0), 0) : 0;

  // Contrato com a construtora: obra, extras, projetos e honorários. O cliente paga com as medições do banco e com a entrada.
  const contratoConstrutora = (r.custoConstrucao ?? 0) + r.extrasTotal + remuneracao + despesasConstrutor;
  const quitacaoLote = r.quitacaoLote ?? 0;
  const agioNaEntrada = r.agioNaEntrada ?? 0;
  const fgtsNaEntrada = r.fgtsNaEntrada ?? 0;
  const fgtsNoLote = r.fgtsNoLote ?? 0;
  const dinheiroEntrada = r.dinheiroEntrada ?? 0;
  const aporteArea = r.aporteParaAreaPlanejada ?? 0;
  // Registros antigos não guardam o crédito nem o valor do contrato: reconstrói pela soma das partes.
  const credito = r.credito ?? quitacaoLote + r.financiamentoConstrucao;
  const valorImovel = r.valorOperacao ?? credito + agioNaEntrada + fgtsNaEntrada + dinheiroEntrada;
  const saldoDevedor = r.saldoDevedor ?? quitacaoLote + fgtsNoLote;
  const saldoLoteNaoCoberto = r.saldoLoteNaoCoberto ?? Math.max(saldoDevedor - fgtsNoLote - quitacaoLote, 0);
  // A entrada em dinheiro paga primeiro o saldo do lote que o banco não cobre; só o resto vai para a obra, junto com o FGTS das medições.
  const entradaObra = Math.max(fgtsNaEntrada - fgtsNoLote, 0) + Math.max(dinheiroEntrada - saldoLoteNaoCoberto, 0);
  const entradaParaConstrutora = Math.min(entradaObra + aporteArea, contratoConstrutora);
  const documentos = despesas.reduce((sum, x) => sum + x.valor, 0) - despesasConstrutor;
  const assinaturaTotal = temEtapa ? r.pagamentoAssinatura ?? 0 : r.desembolsoAssinatura ?? 0;
  // Na linha do tempo, o que se paga na assinatura se divide por destino: lote, entrada (só nos registros antigos) e despesas.
  const assinaturaTerreno = temEtapa ? saldoLoteNaoCoberto : r.complementoLote ?? 0;
  const assinaturaConstrutora = temEtapa ? 0 : dinheiroEntrada;
  return {
    nome: item.nome,
    areaMin,
    areaMax,
    areaPlanejada: r.areaPlanejada ?? areaMin,
    // O que a obra entrega além da casa (muro, portão, piscina...): só os itens com valor.
    itensInclusos: ((item.custos_extras as unknown as { descricao?: string; valor?: number }[] | null) ?? [])
      .filter((x) => (x.valor ?? 0) > 0.005 && (x.descricao ?? "").trim())
      .map((x) => (x.descricao ?? "").trim()),
    renda: item.renda_declarada,
    custos: {
      terreno: item.terreno_valor,
      construcao: (r.custoConstrucao ?? 0) + r.extrasTotal + remuneracao - totalServicos + despesasConstrutor,
      servicos,
      documentos,
      taxasObra,
      juros: r.jurosObra ?? 0,
    },
    // Como o cliente paga a construtora: a entrada vem primeiro e as medições do banco cobrem o resto do contrato.
    contrato: {
      medicoesBanco: Math.max(contratoConstrutora - entradaParaConstrutora, 0),
      entrada: Math.min(entradaObra, entradaParaConstrutora),
      aporte: Math.max(entradaParaConstrutora - entradaObra, 0),
    },
    // Terreno: o banco ajuda a pagar o saldo devedor; o que já foi pago ao vendedor conta como entrada.
    lote: {
      valor: item.terreno_valor,
      saldoDevedor,
      banco: quitacaoLote,
      fgts: fgtsNoLote,
      bolso: saldoLoteNaoCoberto,
      jaPago: r.agioLote ?? Math.max(item.terreno_valor - saldoDevedor, 0),
      percentualDoImovel: valorImovel > 0 ? (item.terreno_valor / valorImovel) * 100 : 0,
    },
    // Valor do imóvel como no contrato com o banco: financiado + entrada (terreno já pago, FGTS e dinheiro).
    imovel: {
      valor: valorImovel,
      financiado: credito,
      entradaTerreno: agioNaEntrada,
      entradaFgts: fgtsNaEntrada,
      entradaDinheiro: dinheiroEntrada,
    },
    pagamento: { bolso: r.desembolsoProprio },
    // O que sai do bolso, por destino: a entrada em dinheiro vai para a obra (faz parte do valor do imóvel);
    // taxas e documentos vêm por fora, como os juros da obra e o acréscimo para a área planejada.
    bolsoDetalhe: {
      entrada: r.dinheiroEntrada ?? 0,
      terreno: r.complementoLote ?? 0,
      taxas: Math.max((r.desembolsoAntesContrato ?? 0) + (r.desembolsoAssinatura ?? 0) - (r.dinheiroEntrada ?? 0) - (r.complementoLote ?? 0), 0),
      juros: r.jurosObra ?? 0,
      area: r.aporteParaAreaPlanejada ?? 0,
    },
    folgaBanco: sobra,
    aporteArea: r.aporteParaAreaPlanejada ?? 0,
    antesContrato: r.desembolsoAntesContrato ?? 0,
    assinatura: assinaturaTotal,
    partesTempo: {
      assinaturaTerreno,
      assinaturaConstrutora,
      assinaturaDespesas: Math.max(assinaturaTotal - assinaturaTerreno - assinaturaConstrutora, 0),
    },
    caixaInicio: r.capitalGiro ?? 0,
    entradaComprovar: temEtapa ? r.dinheiroEntrada ?? 0 : 0,
    primeiraEtapa,
    primeiraEtapaNome: temEtapa ? r.primeiraEtapaNome ?? "1ª etapa" : "",
    primeiraEtapaPercentual: r.primeiraEtapaPercentual ?? 0,
    entradaNaPrimeiraEtapa,
    entradaDuranteObra: temEtapa ? Math.max(entradaNaObra - entradaNaPrimeiraEtapa, 0) : 0,
    mesesObra: r.prazoExecucaoMeses ?? liberacoes.length,
    encargoInicial: liberacoes[0]?.encargo ?? 0,
    encargoFinal: liberacoes[liberacoes.length - 1]?.encargo ?? 0,
    prestacao: r.prestacaoInicial,
    sistema: r.sistemaAmortizacao ?? "SAC",
    prazoMeses: r.prazoFinanciamento ?? 360,
  };
}
