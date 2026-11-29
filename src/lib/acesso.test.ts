import { describe, expect, it } from "vitest";
import { decidirAcesso } from "./acesso";

describe("acesso por compra", () => {
  it("compra aprovada ou concluída libera", () => {
    expect(decidirAcesso(null, "PURCHASE_APPROVED", "HP1")).toBe(true);
    expect(decidirAcesso({ liberado: true, transacao: "HP1" }, "PURCHASE_COMPLETE", "HP1")).toBe(true);
  });

  it("reembolso e contestação bloqueiam", () => {
    expect(decidirAcesso({ liberado: true, transacao: "HP1" }, "PURCHASE_REFUNDED", "HP1")).toBe(false);
    expect(decidirAcesso({ liberado: true, transacao: "HP1" }, "PURCHASE_CHARGEBACK", "HP1")).toBe(false);
    expect(decidirAcesso(null, "PURCHASE_REFUNDED", "HP1")).toBe(false);
  });

  it("aviso repetido de compra devolvida não reabre; compra nova reabre", () => {
    expect(decidirAcesso({ liberado: false, transacao: "HP1" }, "PURCHASE_APPROVED", "HP1")).toBeNull();
    expect(decidirAcesso({ liberado: false, transacao: "HP1" }, "PURCHASE_APPROVED", "HP2")).toBe(true);
  });

  it("devolução de outra compra não derruba a compra válida", () => {
    expect(decidirAcesso({ liberado: true, transacao: "HP2" }, "PURCHASE_REFUNDED", "HP1")).toBeNull();
  });

  it("outros eventos não mudam o acesso", () => {
    for (const evento of ["PURCHASE_CANCELED", "PURCHASE_BILLET_PRINTED", "PURCHASE_PROTEST", "PURCHASE_EXPIRED", "PURCHASE_DELAYED"]) {
      expect(decidirAcesso({ liberado: true, transacao: "HP1" }, evento, "HP1")).toBeNull();
    }
  });
});
