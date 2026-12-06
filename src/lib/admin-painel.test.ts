import { describe, expect, it } from "vitest";
import { montarPainel } from "./admin-painel";
import type { UsuarioAdmin } from "./admin-usuarios";

const agora = Date.parse("2026-12-06T15:00:00Z"); // domingo
const dias = (n: number) => new Date(agora - n * 86400000).toISOString();
const usuario = (id: string, extra: Partial<UsuarioAdmin>): UsuarioAdmin => ({
  id, nome: id, email: `${id}@x.com`, ativo: true, admin: false, situacao: "compra", criadoEm: dias(1), ultimoAcesso: dias(1),
  emailConfirmadoEm: null, telefone: null, registro: null, empresa: null, simulacoes: 0, ultimaSimulacao: null, ultimoEvento: null, ...extra,
});

describe("visão geral do admin", () => {
  const painel = montarPainel({
    agora,
    usuarios: [
      usuario("admin", { admin: true, situacao: "admin", simulacoes: 2 }),
      usuario("ana", { simulacoes: 1 }),
      usuario("beto", { ultimoAcesso: null, criadoEm: dias(40) }),
      usuario("caio", { situacao: "sem_compra", ativo: false, ultimoAcesso: null }),
    ],
    semConta: [{ email: "dani@x.com", nome: "Dani", telefone: null, liberado: true, ultimoEvento: "PURCHASE_APPROVED", atualizadoEm: dias(2) }],
    eventos: [{ email: "eva@x.com", evento: "PURCHASE_REFUNDED", transacao: "HP9", nome: "Eva", telefone: null, criado_em: dias(3) }],
    simulacoes: [
      { id: "s1", user_id: "ana", created_at: dias(0.2), updated_at: dias(0.2) },
      { id: "s2", user_id: "admin", created_at: dias(5), updated_at: dias(5) },
      { id: "s3", user_id: "admin", created_at: dias(200), updated_at: dias(200) },
    ],
  });

  it("deixa o admin fora dos números", () => {
    expect(painel.numeros).toEqual({ usuarios: 3, comCompra: 2, ativos7: 1, novos30: 2, simulacoes: 1, simulacoes30: 1 });
  });

  it("funil da compra até a primeira simulação", () => {
    expect(painel.funil.map((e) => e.valor)).toEqual([3, 2, 1, 1]);
  });

  it("12 semanas, a última é a atual (começa na segunda)", () => {
    expect(painel.semanas).toHaveLength(12);
    expect(painel.semanas[11]!.rotulo).toBe("30/11");
    expect(painel.semanas[11]!.contas).toBe(2);
    expect(painel.semanas[11]!.simulacoes).toBe(1);
  });

  it("alertas com o que fazer", () => {
    expect(painel.alertas.map((a) => [a.tipo, a.quantidade])).toEqual([["sem_conta", 1], ["parado", 1], ["sem_compra", 1], ["reembolso", 1]]);
  });

  it("atividade recente sem o admin e com o nome do usuário, nunca o da simulação", () => {
    expect(painel.atividade[0]).toMatchObject({ titulo: "Criou uma simulação", quem: "ana" });
    expect(painel.atividade.some((a) => a.userId === "admin")).toBe(false);
    expect(painel.atividade.find((a) => a.tipo === "hotmart")).toMatchObject({ titulo: "Reembolso", quem: "Eva" });
  });
});

describe("visão geral sem os dados da Hotmart", () => {
  it("não mostra funil nem alertas de compra que seriam falsos", () => {
    const p = montarPainel({ agora, temCompras: false, usuarios: [usuario("caio", { situacao: "sem_compra", ativo: false })], semConta: [], eventos: [], simulacoes: [] });
    expect(p.funil).toEqual([]);
    expect(p.alertas).toEqual([]);
  });
});
