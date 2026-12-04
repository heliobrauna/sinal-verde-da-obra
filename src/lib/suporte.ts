// Suporte do Sinal Verde pelo WhatsApp Business do Hélio, com a mensagem inicial já escrita.
const NUMERO = '5599982031070'
const MENSAGEM = 'Olá, comprei o Sinal Verde da Obra e preciso de ajuda com:'

export const SUPORTE_WHATSAPP = `https://wa.me/${NUMERO}?text=${encodeURIComponent(MENSAGEM)}`
