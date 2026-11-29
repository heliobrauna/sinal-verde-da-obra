// Acesso por compra: o que cada aviso da Hotmart faz com o acesso do comprador.
export const EVENTOS_LIBERAM = new Set(["PURCHASE_APPROVED", "PURCHASE_COMPLETE"]);
export const EVENTOS_BLOQUEIAM = new Set(["PURCHASE_REFUNDED", "PURCHASE_CHARGEBACK"]);

export type Comprador = { liberado: boolean; transacao: string | null };

// Devolve o novo estado de acesso, ou null quando o aviso não muda nada.
export function decidirAcesso(atual: Comprador | null, evento: string, transacao: string | null): boolean | null {
  if (EVENTOS_LIBERAM.has(evento)) {
    // Aviso atrasado ou repetido de uma compra já devolvida não reabre o acesso.
    if (atual && !atual.liberado && transacao && atual.transacao === transacao) return null;
    return true;
  }
  if (EVENTOS_BLOQUEIAM.has(evento)) {
    // Devolução de outra compra não derruba o acesso dado por uma compra ainda válida.
    if (atual?.liberado && atual.transacao && transacao && atual.transacao !== transacao) return null;
    return false;
  }
  return null;
}
