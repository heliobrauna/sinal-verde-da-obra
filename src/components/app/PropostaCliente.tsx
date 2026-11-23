import type { CSSProperties } from "react";
import { CalendarClock, FileText, HardHat, KeyRound, PenLine, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BRL, NUMBER } from "@/lib/finance";

// Proposta para o cliente que vai morar: linguagem simples, sem margem do construtor e pronta para imprimir.
// A folha tem fundo claro próprio para sair igual na tela e no PDF, independentemente do tema do app.

export type PropostaData = {
  nome: string;
  areaMin: number;
  areaMax: number;
  areaPlanejada: number;
  // Itens além da casa que a obra entrega (muro, portão, piscina...).
  itensInclusos?: string[];
  renda: number;
  // documentos = todas as taxas; taxasObra = a parte paga durante e no fim da obra, com a verba da obra.
  custos: { terreno: number; construcao: number; documentos: number; taxasObra?: number; juros: number; servicos?: { rotulo: string; valor: number }[] };
  // Como o cliente paga a construtora: medições liberadas pelo banco, entrada (FGTS e dinheiro) e o que falta para a casa planejada.
  contrato: { medicoesBanco: number; entrada: number; aporte: number };
  // Terreno: o banco ajuda a pagar o saldo devedor; o que já foi pago ao vendedor conta como entrada.
  lote: { valor: number; saldoDevedor: number; banco: number; fgts: number; bolso: number; jaPago: number; percentualDoImovel: number };
  // Valor do imóvel como no contrato com o banco: financiado + entrada.
  imovel: { valor: number; financiado: number; entradaTerreno: number; entradaFgts: number; entradaDinheiro: number };
  pagamento: { bolso: number };
  bolsoDetalhe: { entrada: number; terreno: number; taxas: number; juros: number; area: number };
  folgaBanco: number;
  aporteArea: number;
  antesContrato: number;
  assinatura: number;
  // Divisão do que se paga na assinatura por destino.
  partesTempo: { assinaturaTerreno: number; assinaturaConstrutora: number; assinaturaDespesas: number };
  caixaInicio: number;
  // Entrada em dinheiro a comprovar no contrato (não é paga ao banco).
  entradaComprovar?: number;
  // 1ª etapa do cronograma, executada antes da 1ª medição: parte com a entrada, parte com caixa que volta.
  primeiraEtapa?: number;
  primeiraEtapaNome?: string;
  primeiraEtapaPercentual?: number;
  entradaNaPrimeiraEtapa?: number;
  entradaDuranteObra?: number;
  mesesObra: number;
  encargoInicial: number;
  encargoFinal: number;
  prestacao: number;
  sistema: "PRICE" | "SAC";
  prazoMeses: number;
};

const LIMITE_RENDA = 30;
// Margem em que o banco costuma aceitar o valor do lote sem pedir avaliação: de 20% a 30% do imóvel.
const LOTE_MIN_PERCENTUAL = 20;
const LOTE_MAX_PERCENTUAL = 30;
export const printExact: CSSProperties = { WebkitPrintColorAdjust: "exact", printColorAdjust: "exact" };
const m2 = (value: number) => `${NUMBER.format(value)} m²`;
const pct = (value: number) => `${value.toLocaleString("pt-BR", { maximumFractionDigits: 0 })}%`;

const COR = {
  construtora: "#10b981",
  terreno: "#8b5cf6",
  despesas: "#0ea5e9",
  juros: "#f59e0b",
  fgts: "#0ea5e9",
  banco: "#10b981",
  dinheiro: "#f59e0b",
} as const;

// Composição do valor do imóvel (casa que se enche): financiado + entrada.
const PARTES_IMOVEL = [
  { key: "financiado", rotulo: "Financiado pelo banco", cor: COR.banco },
  { key: "entradaTerreno", rotulo: "Entrada com o terreno já pago", cor: COR.terreno },
  { key: "entradaFgts", rotulo: "Entrada com o FGTS", cor: COR.fgts },
  { key: "entradaDinheiro", rotulo: "Entrada em dinheiro", cor: COR.dinheiro },
] as const;

export function Bloco({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="@container break-inside-avoid rounded-2xl border border-zinc-200 p-5">
      <h2 className="text-base font-bold text-zinc-900">{titulo}</h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

// Casa desenhada que "se enche" com as partes do valor do imóvel, de baixo para cima.
function CasaQueSeEnche({ imovel }: { imovel: PropostaData["imovel"] }) {
  const total = PARTES_IMOVEL.reduce((sum, parte) => sum + Math.max(imovel[parte.key], 0), 0);
  const topo = 12;
  const base = 172;
  let y = base;
  const faixas = PARTES_IMOVEL.map((parte) => {
    const altura = total > 0 ? (Math.max(imovel[parte.key], 0) / total) * (base - topo) : 0;
    y -= altura;
    return { ...parte, y, altura };
  });
  return (
    <div className="grid items-center gap-5 @md:grid-cols-[160px_1fr]">
      <svg viewBox="0 0 200 180" className="mx-auto w-44" role="img" aria-label="Como o valor do imóvel é dividido entre o financiamento do banco e a sua entrada">
        <defs>
          <clipPath id="casa">
            <path d="M100 12 L188 80 L170 80 L170 172 L30 172 L30 80 L12 80 Z" />
          </clipPath>
        </defs>
        <g clipPath="url(#casa)">
          <rect x="0" y="0" width="200" height="180" fill="#f4f4f5" />
          {faixas.map((faixa) => faixa.altura > 0 && <rect key={faixa.key} x="0" y={faixa.y} width="200" height={faixa.altura} fill={faixa.cor} />)}
        </g>
        <rect x="86" y="128" width="28" height="44" rx="3" fill="#ffffff" fillOpacity="0.55" />
        <rect x="46" y="100" width="26" height="22" rx="3" fill="#ffffff" fillOpacity="0.55" />
        <rect x="128" y="100" width="26" height="22" rx="3" fill="#ffffff" fillOpacity="0.55" />
        <path d="M100 12 L188 80 L170 80 L170 172 L30 172 L30 80 L12 80 Z" fill="none" stroke="#18181b" strokeWidth="3" strokeLinejoin="round" />
      </svg>
      <ul className="space-y-2 text-sm">
        {PARTES_IMOVEL.filter((parte) => imovel[parte.key] > 0.005).map((parte) => (
          <li key={parte.key} className="flex items-center gap-3">
            <span className="size-3.5 shrink-0 rounded-sm" style={{ backgroundColor: parte.cor }} />
            <span className="min-w-0 flex-1 text-zinc-600">{parte.rotulo}</span>
            <span className="shrink-0 whitespace-nowrap font-semibold text-zinc-900">{BRL.format(imovel[parte.key])}</span>
            <span className="w-10 shrink-0 text-right text-xs text-zinc-500">{total > 0 ? pct((imovel[parte.key] / total) * 100) : ""}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export const PARTES_BOLSO = [
  { key: "entrada", rotulo: "Entrada em dinheiro (terreno e obra)" },
  { key: "terreno", rotulo: "Complemento do terreno" },
  { key: "taxas", rotulo: "Despesas adicionais do contrato" },
  { key: "juros", rotulo: "Juros durante a obra" },
  { key: "area", rotulo: "A mais para a casa planejada" },
] as const;

// A entrada faz parte do valor do imóvel e é aplicada na obra; despesas e juros são pagos por fora.
function DetalheBolso({ detalhe, taxasObra }: { detalhe: PropostaData["bolsoDetalhe"]; taxasObra: number }) {
  const partes = PARTES_BOLSO.filter((parte) => detalhe[parte.key] > 0.005);
  if (partes.length < 2) return null;
  return (
    <div className="mt-4 rounded-xl bg-amber-50 p-3 text-xs">
      <p className="font-semibold text-zinc-900">O que sai do seu bolso, em dinheiro</p>
      <ul className="mt-2 space-y-1">
        {partes.map((parte) => (
          <li key={parte.key} className="flex justify-between gap-3">
            <span className="min-w-0 text-zinc-600">{parte.rotulo}</span>
            <span className="shrink-0 whitespace-nowrap font-semibold text-zinc-900">{BRL.format(detalhe[parte.key])}</span>
          </li>
        ))}
      </ul>
      {taxasObra > 0.005 && <p className="mt-2 text-zinc-500">As taxas da obra e a averbação ({BRL.format(taxasObra)}) são pagas com a verba da obra.</p>}
    </div>
  );
}

// Tamanho da casa para o cliente: área construída total e o que mais a obra entrega; a faixa viável é do construtor.
function TamanhoCasa({ areaPlanejada, itensInclusos }: Pick<PropostaData, "areaPlanejada" | "itensInclusos">) {
  const itens = itensInclusos ?? [];
  return (
    <div>
      <p className="text-3xl font-bold">{areaPlanejada.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} m²</p>
      <p className="mt-1 text-sm text-zinc-600">de área construída</p>
      {itens.length > 0 && (
        <div className="mt-4">
          <p className="text-sm text-zinc-600">A obra também inclui:</p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {itens.map((item) => (
              <li key={item} className="rounded-full bg-emerald-50 px-3 py-1 text-sm font-medium text-emerald-800">{item}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export function Semaforo({ status, titulo, texto }: { status: "verde" | "amarelo" | "vermelho"; titulo: string; texto: string }) {
  const luzes = [
    { key: "vermelho", cor: "#ef4444" },
    { key: "amarelo", cor: "#f59e0b" },
    { key: "verde", cor: "#10b981" },
  ] as const;
  return (
    <div className="flex items-center gap-5">
      <div className="flex shrink-0 flex-col gap-1.5 rounded-2xl bg-zinc-900 p-2">
        {luzes.map((luz) => (
          <span key={luz.key} className="size-6 rounded-full" style={{ backgroundColor: luz.cor, opacity: luz.key === status ? 1 : 0.18 }} />
        ))}
      </div>
      <div>
        <p className="text-lg font-bold text-zinc-900">{titulo}</p>
        <p className="mt-1 text-sm text-zinc-600">{texto}</p>
      </div>
    </div>
  );
}

type ParteTempo = { rotulo: string; valor: number; cor: string };

function LinhaDoTempo({ data }: { data: PropostaData }) {
  const comEtapa = Boolean(data.primeiraEtapaNome);
  const parcelaObra = `Parcela de obra de ${BRL.format(data.encargoInicial)} a ${BRL.format(data.encargoFinal)} por mês`;
  const partesEtapa = [
    (data.entradaNaPrimeiraEtapa ?? 0) > 0.005 ? `${BRL.format(data.entradaNaPrimeiraEtapa ?? 0)} da sua entrada` : "",
    data.caixaInicio > 0.005 ? `${BRL.format(data.caixaInicio)} de caixa que volta com a medição` : "",
  ].filter(Boolean).join(" + ");
  const { assinaturaTerreno, assinaturaConstrutora, assinaturaDespesas } = data.partesTempo;
  const construtora = (valor: number): ParteTempo => ({ rotulo: "Construtora", valor, cor: COR.construtora });
  const terreno = (valor: number): ParteTempo => ({ rotulo: "Terreno", valor, cor: COR.terreno });
  const despesas = (valor: number): ParteTempo => ({ rotulo: "Despesas", valor, cor: COR.despesas });
  const passos: { icone: typeof FileText; titulo: string; valor: number; texto: string; partes?: ParteTempo[] }[] = comEtapa
    ? [
        { icone: FileText, titulo: "Antes do contrato", valor: data.antesContrato, texto: "Projetos, alvará e certidões", partes: [despesas(data.antesContrato)] },
        {
          icone: PenLine,
          titulo: "Na assinatura",
          valor: data.assinatura,
          texto: `${assinaturaTerreno > 0.005 ? "Cartório, taxas do contrato e saldo do terreno" : "Cartório e taxas do contrato"}${(data.entradaComprovar ?? 0) > 0.005 ? `. A entrada (${BRL.format(data.entradaComprovar ?? 0)}) só precisa ser comprovada: ela é gasta na obra` : ""}`,
          partes: [terreno(assinaturaTerreno), despesas(assinaturaDespesas)],
        },
        {
          icone: HardHat,
          titulo: "Até a 1ª medição",
          valor: data.primeiraEtapa ?? 0,
          texto: `${data.primeiraEtapaNome} (${NUMBER.format(data.primeiraEtapaPercentual ?? 0)}% da obra)${partesEtapa ? `: ${partesEtapa}` : ""}`,
          partes: [construtora(data.primeiraEtapa ?? 0)],
        },
        {
          icone: HardHat,
          titulo: `Obra · ${data.mesesObra} meses`,
          valor: data.entradaDuranteObra ?? 0,
          texto: `${(data.entradaDuranteObra ?? 0) > 0.005 ? "Restante da sua entrada, aplicado aos poucos. " : ""}${parcelaObra}`,
          partes: [construtora(data.entradaDuranteObra ?? 0)],
        },
      ]
    : [
        { icone: FileText, titulo: "Antes do contrato", valor: data.antesContrato, texto: "Projetos, alvará e certidões", partes: [despesas(data.antesContrato)] },
        {
          icone: PenLine,
          titulo: "Na assinatura",
          valor: data.assinatura,
          texto: "Entrada em dinheiro, taxas e cartório",
          partes: [construtora(assinaturaConstrutora), terreno(assinaturaTerreno), despesas(assinaturaDespesas)],
        },
        {
          icone: HardHat,
          titulo: `Obra · ${data.mesesObra} meses`,
          valor: data.caixaInicio,
          texto: `${data.caixaInicio > 0.005 ? "Caixa para começar (volta com as medições). " : ""}${parcelaObra}`,
          partes: [construtora(data.caixaInicio)],
        },
      ];
  passos.push(
    { icone: KeyRound, titulo: "Chaves na mão", valor: 0, texto: "Obra concluída e averbada" },
    { icone: CalendarClock, titulo: "Prestação", valor: data.prestacao, texto: data.sistema === "SAC" ? `Primeira parcela, depois diminui · ${data.prazoMeses} meses` : `Parcela fixa · ${data.prazoMeses} meses` },
  );
  return (
    <div>
      <ol className={`grid gap-4 ${passos.length > 5 ? "@3xl:grid-cols-6" : "@3xl:grid-cols-5"}`}>
        {passos.map((passo, index) => {
          const partes = (passo.partes ?? []).filter((parte) => parte.valor > 0.005);
          return (
            <li key={passo.titulo + index} className="relative flex gap-3 @3xl:flex-col @3xl:items-center @3xl:text-center">
              {index < passos.length - 1 && <span className="absolute left-5 top-11 h-[calc(100%-1.75rem)] w-0.5 bg-emerald-200 @3xl:left-[calc(50%+1.5rem)] @3xl:top-5 @3xl:h-0.5 @3xl:w-[calc(100%-2rem)]" />}
              <span className="relative z-10 flex size-10 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-white">
                <passo.icone className="size-5" />
              </span>
              <div>
                <p className="text-sm font-semibold text-zinc-900">{passo.titulo}</p>
                {passo.valor > 0.005 && <p className="text-base font-bold text-emerald-700">{BRL.format(passo.valor)}{passo.icone === CalendarClock ? "/mês" : ""}</p>}
                {partes.length > 1 && (
                  <ul className="mt-1 space-y-0.5 text-xs text-zinc-600 @3xl:flex @3xl:flex-col @3xl:items-center">
                    {partes.map((parte) => (
                      <li key={parte.rotulo} className="flex items-center gap-1.5">
                        <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: parte.cor }} />
                        {parte.rotulo} {BRL.format(parte.valor)}
                      </li>
                    ))}
                  </ul>
                )}
                {partes.length === 1 && (
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-zinc-600 @3xl:justify-center">
                    <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: partes[0]!.cor }} />
                    {partes[0]!.rotulo}
                  </p>
                )}
                <p className="mt-0.5 text-xs text-zinc-500">{passo.texto}</p>
              </div>
            </li>
          );
        })}
      </ol>
      <p className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-500">
        {[["Construtora", COR.construtora], ["Terreno", COR.terreno], ["Despesas (tributos, cartório e banco)", COR.despesas]].map(([rotulo, cor]) => (
          <span key={rotulo} className="flex items-center gap-1.5">
            <span className="size-2 rounded-full" style={{ backgroundColor: cor }} />
            {rotulo}
          </span>
        ))}
      </p>
    </div>
  );
}

function PrestacaoRenda({ prestacao, renda }: { prestacao: number; renda: number }) {
  const percentual = renda > 0 ? (prestacao / renda) * 100 : 0;
  const cor = percentual <= LIMITE_RENDA ? "#10b981" : "#ef4444";
  return (
    <div>
      <div className="relative h-5 overflow-hidden rounded-full bg-zinc-100">
        <div className="h-full rounded-full" style={{ width: `${Math.min(percentual, 100)}%`, backgroundColor: cor }} />
        <div className="absolute inset-y-0 w-0.5 bg-zinc-900" style={{ left: `${LIMITE_RENDA}%` }} />
      </div>
      <div className="mt-2 flex flex-wrap justify-between gap-x-4 gap-y-1 text-xs text-zinc-500">
        <span>Prestação {BRL.format(prestacao)} · {percentual.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}% da renda</span>
        <span>Limite do banco: {LIMITE_RENDA}%</span>
      </div>
      <p className="mt-2 text-sm text-zinc-700">Renda informada: <strong className="text-zinc-900">{BRL.format(renda)}</strong> por mês.</p>
      <p className="mt-1 text-xs text-zinc-500">Como no simulador da Caixa, a parcela não inclui a TR, que varia e pode alterar um pouco o valor.</p>
    </div>
  );
}

export type SinalProposta = "verde" | "amarelo" | "vermelho";

// Números-chave da proposta, usados também nos cards da lista de simulações.
export function resumoProposta(data: PropostaData) {
  const custoTotal = data.custos.terreno + data.custos.construcao + data.custos.documentos + data.custos.juros + (data.custos.servicos ?? []).reduce((sum, x) => sum + x.valor, 0);
  const comprometimento = data.renda > 0 ? (data.prestacao / data.renda) * 100 : 0;
  const status: SinalProposta = comprometimento > LIMITE_RENDA ? "vermelho" : data.aporteArea > 0.005 ? "amarelo" : "verde";
  return { custoTotal, comprometimento, status };
}

function Faixa({ rotulo, valor, detalhe, destaque }: { rotulo: string; valor: number; detalhe: string; destaque?: boolean }) {
  return (
    <div className={`rounded-xl p-4 ${destaque ? "bg-emerald-50" : "bg-zinc-50"}`}>
      <p className="text-xs font-medium text-zinc-500">{rotulo}</p>
      <p className="mt-1 text-xl font-bold text-zinc-900">{BRL.format(valor)}</p>
      <p className="mt-0.5 text-xs text-zinc-500">{detalhe}</p>
    </div>
  );
}

function Secao({ numero, titulo, total, children }: { numero?: number; titulo: string; total?: number; children: React.ReactNode }) {
  return (
    <div className="border-t border-zinc-200 pt-4 first:border-t-0 first:pt-0">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-sm font-bold text-zinc-900">{numero ? `${numero}. ` : ""}{titulo}</h3>
        {total !== undefined && <p className="shrink-0 whitespace-nowrap text-lg font-bold text-zinc-900">{BRL.format(total)}</p>}
      </div>
      <div className="mt-2 space-y-1.5 text-sm">{children}</div>
    </div>
  );
}

function Linha({ rotulo, valor, cor, nota }: { rotulo: string; valor: number; cor?: string; nota?: string }) {
  if (valor <= 0.005) return null;
  return (
    <div>
      <div className="flex items-center gap-3">
        {cor && <span className="size-3 shrink-0 rounded-sm" style={{ backgroundColor: cor }} />}
        <span className="min-w-0 flex-1 text-zinc-600">{rotulo}</span>
        <span className="shrink-0 whitespace-nowrap font-semibold text-zinc-900">{BRL.format(valor)}</span>
      </div>
      {nota && <p className={`mt-0.5 text-xs text-zinc-500 ${cor ? "pl-6" : ""}`}>{nota}</p>}
    </div>
  );
}

// Explica, caso a caso, como o terreno entra na operação: já pago, saldo quitado pelo banco ou saldo que passa do limite.
function textoTerreno(lote: PropostaData["lote"]) {
  if (lote.saldoDevedor <= 0.005) return "O terreno já está pago. O valor dele entra como parte da sua entrada.";
  const comFgts = lote.fgts > 0.005 ? `, com ${BRL.format(lote.fgts)} do seu FGTS pagos na assinatura` : "";
  if (lote.bolso <= 0.005) {
    return `O banco ajuda a pagar o terreno, como faz com a obra: o saldo devedor de ${BRL.format(lote.saldoDevedor)} é quitado${comFgts}, e você não precisa pagá-lo em dinheiro.`;
  }
  return `O banco paga ${BRL.format(lote.banco)} do saldo devedor${comFgts}. Os outros ${BRL.format(lote.bolso)} passam do que o banco financia para o terreno e saem do seu dinheiro, na assinatura.`;
}

export function PropostaCliente({ data }: { data: PropostaData }) {
  const { custoTotal, comprometimento, status } = resumoProposta(data);
  const sinal = {
    verde: { titulo: "Sinal verde!", texto: "A casa planejada cabe no orçamento e a prestação fica dentro do que o banco aceita." },
    amarelo: { titulo: "Sinal amarelo", texto: `A casa cabe, mas precisa de ${BRL.format(data.aporteArea)} a mais do seu bolso para chegar a ${m2(data.areaPlanejada)}.` },
    vermelho: { titulo: "Sinal vermelho", texto: `A prestação passa de ${LIMITE_RENDA}% da renda; o banco tende a não aprovar. Vale reduzir a casa ou o financiamento.` },
  }[status];
  const servicos = data.custos.servicos ?? [];
  const contratoConstrutora = data.custos.construcao + servicos.reduce((sum, x) => sum + x.valor, 0);
  const despesasContrato = Math.max(data.custos.documentos - (data.custos.taxasObra ?? 0), 0);
  const despesasAdicionais = data.custos.documentos;
  const loteForaDaMargem = data.lote.saldoDevedor > 0.005 && (data.lote.percentualDoImovel > LOTE_MAX_PERCENTUAL || data.lote.percentualDoImovel < LOTE_MIN_PERCENTUAL);
  const percentualFinanciado = data.imovel.valor > 0 ? (data.imovel.financiado / data.imovel.valor) * 100 : 0;

  return (
    <div>
      <div className="mb-4 flex justify-end print:hidden">
        <Button type="button" onClick={() => window.print()}>
          <Printer />
          Imprimir ou salvar PDF
        </Button>
      </div>
      <article className="mx-auto max-w-4xl space-y-5 rounded-3xl border border-zinc-200 bg-white p-6 text-zinc-900 shadow-sm md:p-10 print:max-w-none print:rounded-none print:border-0 print:p-0 print:shadow-none" style={printExact}>
        <header className="flex flex-wrap items-end justify-between gap-3 border-b border-zinc-200 pb-5">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">Proposta · Sinal Verde da Obra</p>
            <h1 className="mt-1 text-2xl font-bold md:text-3xl">{data.nome}</h1>
          </div>
          <p className="text-sm text-zinc-500">{new Date().toLocaleDateString("pt-BR")}</p>
        </header>

        <Semaforo status={status} titulo={sinal.titulo} texto={sinal.texto} />

        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Faixa rotulo="Valor do imóvel" valor={data.imovel.valor} detalhe="Terreno e obra, como no contrato com o banco" />
          <Faixa rotulo="Financiado pelo banco" valor={data.imovel.financiado} detalhe={`${pct(percentualFinanciado)} do valor do imóvel`} />
          <Faixa rotulo="Do seu bolso" valor={data.pagamento.bolso} detalhe="Em dinheiro, ao longo do processo" destaque />
          <Faixa rotulo="Prestação depois da obra" valor={data.prestacao} detalhe={data.sistema === "SAC" ? "Primeira parcela, depois diminui" : "Parcela fixa"} />
        </div>

        <Bloco titulo="Quanto custa a sua casa">
          <div className="space-y-4">
            <Secao numero={1} titulo="Construção da casa" total={contratoConstrutora}>
              <p className="text-xs text-zinc-500">Valor do contrato com a construtora.</p>
              <Linha rotulo="Obra" valor={data.custos.construcao} cor={COR.construtora} />
              {servicos.map((servico) => <Linha key={servico.rotulo} rotulo={servico.rotulo} valor={servico.valor} cor={COR.construtora} />)}
              <div className="mt-2 rounded-xl bg-zinc-50 p-3">
                <p className="text-xs font-semibold text-zinc-900">Como você paga a construtora</p>
                <div className="mt-2 space-y-1.5">
                  <Linha rotulo="Medições liberadas pelo banco" valor={data.contrato.medicoesBanco} nota="O banco paga a obra por etapa, depois de cada vistoria." />
                  <Linha rotulo="Sua entrada (FGTS e dinheiro em conta)" valor={data.contrato.entrada} />
                  <Linha rotulo="A mais para a casa planejada" valor={data.contrato.aporte} nota="Valor do seu bolso para chegar à área planejada." />
                </div>
              </div>
            </Secao>

            <Secao numero={2} titulo="Terreno" total={data.custos.terreno}>
              <Linha rotulo="Saldo devedor do terreno" valor={data.lote.saldoDevedor} cor={COR.terreno} />
              <Linha rotulo="Pago pelo banco" valor={data.lote.banco} />
              <Linha rotulo="Pago com o seu FGTS" valor={data.lote.fgts} />
              <Linha rotulo="Sai do seu dinheiro, na assinatura" valor={data.lote.bolso} />
              <Linha rotulo="Já pago por você (conta como entrada)" valor={data.lote.jaPago} />
              <p className="text-xs text-zinc-500">{textoTerreno(data.lote)}</p>
              {loteForaDaMargem && (
                <p className="rounded-lg bg-amber-50 p-2 text-xs text-zinc-700">
                  O terreno representa {pct(data.lote.percentualDoImovel)} do imóvel. O banco costuma aceitar de {LOTE_MIN_PERCENTUAL}% a {LOTE_MAX_PERCENTUAL}% sem avaliação. Fora dessa margem ele pode pedir uma avaliação própria, e os valores podem mudar.
                </p>
              )}
            </Secao>

            <Secao numero={3} titulo="Valor do imóvel no contrato com o banco" total={data.imovel.valor}>
              <Linha rotulo="Financiado pelo banco" valor={data.imovel.financiado} cor={COR.banco} />
              <Linha rotulo="Entrada: terreno já pago" valor={data.imovel.entradaTerreno} cor={COR.terreno} />
              <Linha rotulo="Entrada: FGTS" valor={data.imovel.entradaFgts} cor={COR.fgts} />
              <Linha rotulo="Entrada: dinheiro em conta" valor={data.imovel.entradaDinheiro} cor={COR.dinheiro} />
            </Secao>

            <Secao numero={4} titulo="Despesas adicionais" total={despesasAdicionais + data.custos.juros}>
              <p className="text-xs text-zinc-500">Vão para tributos, cartório e banco, e não para a construtora.</p>
              <Linha rotulo="Documentos e taxas do contrato" valor={despesasContrato} cor={COR.despesas} />
              <Linha rotulo="Taxas da obra e averbação" valor={data.custos.taxasObra ?? 0} cor={COR.despesas} nota="Pagas com a verba da obra." />
              <Linha rotulo="Juros durante a obra" valor={data.custos.juros} cor={COR.juros} nota="Pagos todo mês ao banco, só sobre o que já foi liberado." />
            </Secao>

            <div className="flex items-baseline justify-between gap-3 rounded-xl bg-emerald-50 p-3">
              <p className="text-sm font-bold text-zinc-900">Custo total para ter a casa pronta</p>
              <p className="shrink-0 whitespace-nowrap text-xl font-bold text-emerald-800">{BRL.format(custoTotal)}</p>
            </div>
          </div>
        </Bloco>

        <Bloco titulo="Como o valor do imóvel é pago">
          <CasaQueSeEnche imovel={data.imovel} />
          <DetalheBolso detalhe={data.bolsoDetalhe} taxasObra={data.custos.taxasObra ?? 0} />
          {data.folgaBanco > 0.005 && <p className="mt-4 text-xs text-zinc-500">O seu crédito ainda tem folga de {BRL.format(data.folgaBanco)} para imprevistos ou para ampliar a casa.</p>}
        </Bloco>

        <Bloco titulo="O tamanho da casa">
          <TamanhoCasa areaPlanejada={data.areaPlanejada} itensInclusos={data.itensInclusos ?? []} />
        </Bloco>

        <Bloco titulo="Quando você vai precisar de dinheiro">
          <LinhaDoTempo data={data} />
        </Bloco>

        {data.prestacao > 0.005 && data.renda > 0 && (
          <Bloco titulo="A prestação depois da obra cabe na renda?">
            <PrestacaoRenda prestacao={data.prestacao} renda={data.renda} />
          </Bloco>
        )}

        <footer className="border-t border-zinc-200 pt-4 text-xs text-zinc-500">
          Estimativa para planejamento, sujeita à análise de crédito e à avaliação do banco. Valores de cartório, prefeitura e seguros podem variar.
        </footer>
      </article>
    </div>
  );
}
