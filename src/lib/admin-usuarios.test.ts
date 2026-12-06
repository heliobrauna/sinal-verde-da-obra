import { describe, expect, it } from "vitest";
import { csvUsuarios, linhaDoTempo, linkWhatsApp, montarUsuarios, situacaoDe } from "./admin-usuarios";

const perfil = (id: string, email: string, ativo: boolean, created_at = "2026-11-01T10:00:00Z") => ({ id, nome: "", email, ativo, created_at });
const comprador = (email: string, liberado: boolean, ultimo_evento: string) => ({ email, liberado, transacao: "HP1", ultimo_evento, updated_at: "2026-11-02T10:00:00Z" });

describe("painel de usuários", () => {
  it("classifica o acesso de cada usuário", () => {
    expect(situacaoDe({ ativo: false }, true, undefined)).toBe("admin");
    expect(situacaoDe({ ativo: true }, false, comprador("a@x.com", true, "PURCHASE_APPROVED"))).toBe("compra");
    expect(situacaoDe({ ativo: false }, false, comprador("a@x.com", true, "PURCHASE_APPROVED"))).toBe("desativado");
    expect(situacaoDe({ ativo: false }, false, comprador("a@x.com", false, "PURCHASE_REFUNDED"))).toBe("reembolso");
    expect(situacaoDe({ ativo: false }, false, comprador("a@x.com", false, "PURCHASE_CHARGEBACK"))).toBe("chargeback");
    expect(situacaoDe({ ativo: true }, false, undefined)).toBe("manual");
    expect(situacaoDe({ ativo: false }, false, undefined)).toBe("sem_compra");
  });

  it("monta o link do WhatsApp com ou sem DDI", () => {
    expect(linkWhatsApp("(85) 99999-1234")).toBe("https://wa.me/5585999991234");
    expect(linkWhatsApp("+55 85 99999-1234")).toBe("https://wa.me/5585999991234");
    expect(linkWhatsApp("1234")).toBeNull();
    expect(linkWhatsApp(null)).toBeNull();
  });

  it("junta perfil, compra, login e simulações e lista compradores sem conta", () => {
    const { usuarios, semConta } = montarUsuarios({
      perfis: [perfil("u1", "Ana@x.com", true)],
      admins: new Set(),
      compradores: [comprador("ana@x.com", true, "PURCHASE_APPROVED"), comprador("beto@x.com", true, "PURCHASE_APPROVED")],
      eventos: [
        { email: "beto@x.com", evento: "PURCHASE_APPROVED", transacao: "HP2", nome: "Beto", telefone: "85 98888-7777", criado_em: "2026-11-03T10:00:00Z" },
        { email: "ana@x.com", evento: "PURCHASE_APPROVED", transacao: "HP1", nome: "Ana Lima", telefone: "11 97777-6666", criado_em: "2026-11-01T09:00:00Z" },
        { email: "caio@x.com", evento: "PURCHASE_OUT_OF_SHOPPING_CART", transacao: null, nome: "Caio", telefone: null, criado_em: "2026-11-04T10:00:00Z" },
      ],
      logins: [{ id: "u1", last_sign_in_at: "2026-11-05T10:00:00Z", email_confirmed_at: "2026-11-01T10:05:00Z", user_metadata: { telefone: "85 91111-2222" } }],
      simulacoes: [
        { id: "s1", user_id: "u1", created_at: "2026-11-02T10:00:00Z", updated_at: "2026-11-02T10:00:00Z" },
        { id: "s2", user_id: "u1", created_at: "2026-11-03T10:00:00Z", updated_at: "2026-11-06T10:00:00Z" },
      ],
    });
    expect(usuarios[0]).toMatchObject({ nome: "Ana Lima", situacao: "compra", telefone: "85 91111-2222", simulacoes: 2, ultimaSimulacao: "2026-11-06T10:00:00Z", ultimoAcesso: "2026-11-05T10:00:00Z" });
    expect(semConta.map((c) => c.email)).toEqual(["caio@x.com", "beto@x.com"]);
    expect(semConta[1]).toMatchObject({ nome: "Beto", telefone: "85 98888-7777", liberado: true });
  });

  it("linha do tempo do mais recente para o mais antigo, com a compra antiga sem histórico", () => {
    const marcos = linhaDoTempo({
      usuario: { criadoEm: "2026-11-01T10:00:00Z", emailConfirmadoEm: null, ultimoAcesso: "2026-11-05T10:00:00Z" },
      eventos: [],
      comprador: comprador("a@x.com", true, "PURCHASE_APPROVED"),
      simulacoes: [{ nome: "Casa", created_at: "2026-11-03T10:00:00Z", updated_at: "2026-11-03T10:00:00Z" }],
    });
    expect(marcos.map((m) => m.titulo)).toEqual(["Último acesso", "Criou uma simulação", "Compra aprovada", "Criou a conta"]);
  });

  it("exporta CSV para o Excel com ponto e vírgula", () => {
    const csv = csvUsuarios([{ id: "u1", nome: "Ana; Lima", email: "a@x.com", ativo: true, admin: false, situacao: "manual", criadoEm: "2026-11-01T10:00:00Z", ultimoAcesso: null, emailConfirmadoEm: null, telefone: null, registro: null, empresa: null, simulacoes: 0, ultimaSimulacao: null, ultimoEvento: null }]);
    expect(csv.startsWith("﻿Nome;E-mail")).toBe(true);
    expect(csv).toContain('"Ana; Lima";a@x.com;;Liberado à mão;sim;0;');
  });
});
