import { describe, expect, it } from "vitest";
import type { Tables } from "@/integrations/supabase/types";
import { CONTRATO_PADRAO, montarContrato, parcelasAdiantadas, podeGerarContrato, reaisPorExtenso } from "./contrato";

const construtor = { nome: "Construtora Teste", documento: "00.000.000/0001-00", endereco: "Rua A, 1", registro: "CREA 1" };
const dados = { ...CONTRATO_PADRAO, aprovadoEm: "2026-11-29" };

function simulacao(resultado: Record<string, unknown>, objetivo = "morar") {
  return {
    objetivo, estado: "CE", padrao_acabamento: "normal", custos_extras: [{ descricao: "Muro", valor: 10000 }], resultado,
  } as unknown as Tables<"simulacoes">;
}

const base = {
  custoConstrucao: 260000, extrasTotal: 10000, areaPlanejada: 100,
  remuneracaoDetalhe: { margem: 25000, administracao: 3000, projetos: 2000, honorarios: 0 },
  financiamentoConstrucao: 240000, fgtsNaEntrada: 20000, fgtsNoLote: 20000, dinheiroEntradaNaObra: 60000,
  liberacoesMensais: [9, 15, 20, 20, 20, 16].map((percentual, i) => ({ mes: i + 1, percentual })),
  cronograma: [{ nome: "Fundação", percentual: 15 }, { nome: "Estrutura", percentual: 85 }],
  despesas: [{ categoria: "Durante a obra", nome: "INSS da obra", valor: 3000 }],
};

describe("contrato de construção", () => {
  it("adianta um mês, retém 5% até a averbação e soma o preço", () => {
    const v = parcelasAdiantadas(300000, [9, 15, 20, 20, 20, 16], 5);
    expect(v).toEqual([27000, 45000, 60000, 60000, 60000, 33000, 15000]);
    expect(v.reduce((s, x) => s + x, 0)).toBe(300000);
  });

  it("empreitada global: preço = obra + remuneração, com o lucro diluído nas parcelas", () => {
    const c = montarContrato(simulacao(base), dados, construtor)!;
    expect(c.preco).toBe(300000);
    expect(c.parteRemuneracao).toBeCloseTo(0.1);
    expect(c.parcelas[0]!.valor).toBe(27000);
    expect(c.parcelas[0]!.proprio).toBe(27000);
    expect(c.parcelas.reduce((s, p) => s + p.valor, 0)).toBeCloseTo(300000, 6);
    expect(c.retencaoValor).toBe(15000);
    expect(c.parcelas[1]!.banco).toBeCloseTo(240000 * 0.09, 6);
    expect(c.itensInclusos).toEqual(["Muro"]);
    expect(c.padrao).toBe("Ouro");
    expect(c.despesasContratante).toEqual(["INSS da obra"]);
  });

  it("administração: custo pela obra e taxa paga em cada medição", () => {
    const c = montarContrato(simulacao(base), { ...dados, modalidade: "administracao" }, construtor)!;
    expect(c.taxaAdministracao).toBeCloseTo((30000 / 270000) * 100, 6);
    expect(c.parcelas.reduce((s, p) => s + p.valor, 0)).toBeCloseTo(270000, 6);
    expect(c.parcelasTaxa.reduce((s, p) => s + p.valor, 0)).toBeCloseTo(30000, 6);
    expect(c.retencaoValor).toBe(0);
  });

  it("venda: só com investidor, sem a margem no preço", () => {
    expect(podeGerarContrato(simulacao(base, "vender"))).toBe(false);
    const c = montarContrato(simulacao({ ...base, temInvestidor: true, participacaoInvestidor: 70 }, "vender"), dados, construtor)!;
    expect(c.preco).toBe(275000);
    expect(c.participacaoConstrutor).toBe(30);
    expect(c.usaFgts).toBe(false);
  });

  it("escreve o valor por extenso", () => {
    expect(reaisPorExtenso(300000)).toBe("trezentos mil reais");
    expect(reaisPorExtenso(1234.56)).toBe("mil duzentos e trinta e quatro reais e cinquenta e seis centavos");
    expect(reaisPorExtenso(101000)).toBe("cento e um mil reais");
    expect(reaisPorExtenso(1000100)).toBe("um milhão e cem reais");
    expect(reaisPorExtenso(2000000)).toBe("dois milhões de reais");
  });
});
