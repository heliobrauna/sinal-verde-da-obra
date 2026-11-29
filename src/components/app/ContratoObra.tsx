import type { ReactNode } from "react";
import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { printExact } from "@/components/app/PropostaCliente";
import { BRL, NUMBER } from "@/lib/finance";
import { reaisPorExtenso, type ContratoData } from "@/lib/contrato";

// Minuta sucinta do contrato de construção, na mesma folha clara da proposta: pronta para imprimir, salvar em PDF
// e assinar digitalmente. Os detalhes técnicos ficam no memorial descritivo, citado como anexo.

const vazio = (texto: string, rotulo: string) => (texto.trim() ? texto.trim() : `[${rotulo}]`);
const pct = (valor: number) => `${NUMBER.format(valor)}%`;
const valorExtenso = (valor: number) => `${BRL.format(valor)} (${reaisPorExtenso(valor)})`;

function Clausula({ numero, titulo, children }: { numero: number; titulo: string; children: ReactNode }) {
  return (
    <section className="break-inside-avoid">
      <h2 className="text-sm font-bold uppercase tracking-wide text-zinc-900">Cláusula {numero}ª · {titulo}</h2>
      <div className="mt-2 space-y-2 text-sm leading-relaxed text-zinc-700">{children}</div>
    </section>
  );
}

function Assinatura({ nome, papel }: { nome: string; papel: string }) {
  return (
    <div className="pt-10 text-center text-sm">
      <div className="border-t border-zinc-400 pt-2 font-semibold text-zinc-900">{nome}</div>
      <div className="text-xs text-zinc-500">{papel}</div>
    </div>
  );
}

export function ContratoObra({ data }: { data: ContratoData }) {
  const { dados, construtor } = data;
  const c = dados.contratante;
  const global = data.modalidade === "global";
  const contratante = vazio(c.nome, "nome do contratante");
  const contratada = vazio(construtor.nome, "nome ou razão social do construtor");
  const municipio = vazio(dados.imovel.municipio, "município");
  const qualificacao = [
    c.estadoCivil.trim(),
    c.profissao.trim(),
    `CPF ${vazio(c.cpf, "CPF")}`,
    c.rg.trim() ? `RG ${c.rg.trim()}` : "",
    `residente em ${vazio(c.endereco, "endereço")}`,
  ].filter(Boolean).join(", ");
  const itens = data.itensInclusos.length ? `, incluindo ${data.itensInclusos.join(", ")}` : "";
  const despesas = data.despesasContratante.length ? data.despesasContratante.join(", ") : "vistorias do agente financeiro e averbação da construção";
  let n = 0;
  const proxima = () => ++n;

  return (
    <div>
      <div className="mb-4 flex justify-end print:hidden">
        <Button type="button" onClick={() => window.print()}>
          <Printer />
          Imprimir ou salvar PDF
        </Button>
      </div>
      <article className="mx-auto max-w-4xl space-y-6 rounded-3xl border border-zinc-200 bg-white p-6 text-zinc-900 shadow-sm md:p-10 print:max-w-none print:rounded-none print:border-0 print:p-0 print:shadow-none" style={printExact}>
        <header className="border-b border-zinc-200 pb-5 text-center">
          <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">Minuta · revise com seu advogado antes de assinar</p>
          <h1 className="mt-2 text-xl font-bold md:text-2xl">
            {global ? "Contrato de empreitada global para construção de imóvel residencial" : "Contrato de construção de imóvel residencial por administração"}
          </h1>
        </header>

        <section className="space-y-2 text-sm leading-relaxed text-zinc-700">
          <p>
            <strong className="text-zinc-900">CONTRATANTE:</strong> {contratante}, {qualificacao}
            {c.conjuge.trim() ? `, e seu cônjuge ${c.conjuge.trim()}` : ""}.
          </p>
          <p>
            <strong className="text-zinc-900">CONTRATADA:</strong> {contratada}, CPF/CNPJ {vazio(construtor.documento, "CPF ou CNPJ")}
            {construtor.registro.trim() ? `, ${construtor.registro.trim()}` : ""}, com endereço em {vazio(construtor.endereco, "endereço do construtor")}.
          </p>
          <p>As partes acima ajustam o presente contrato, que se regerá pelas cláusulas seguintes.</p>
        </section>

        <Clausula numero={proxima()} titulo="Objeto">
          <p>
            A CONTRATADA executará, {global ? "por empreitada global, com fornecimento de materiais e mão de obra" : "por administração, por conta e custo do CONTRATANTE"}, a construção de um imóvel residencial com {NUMBER.format(data.area)} m² de área construída, padrão de acabamento {data.padrao}{itens}, conforme projeto aprovado pela Prefeitura e Memorial Descritivo (Anexo I), que integram este contrato.
          </p>
          {data.vender && (
            <p>
              O imóvel será financiado em nome do CONTRATANTE e destina-se à venda após a conclusão.
              {data.participacaoConstrutor > 0 && ` A participação da CONTRATADA no resultado da venda (${pct(data.participacaoConstrutor)} do lucro, após a devolução do capital e o retorno mínimo do CONTRATANTE) é regida por instrumento próprio.`}
            </p>
          )}
        </Clausula>

        <Clausula numero={proxima()} titulo="Imóvel">
          <p>
            A obra será executada no lote situado em {vazio(dados.imovel.endereco, "endereço do lote")}, objeto da matrícula nº {vazio(dados.imovel.matricula, "matrícula")} do {vazio(dados.imovel.cartorio, "Cartório de Registro de Imóveis")}, em {municipio}/{data.uf}.
          </p>
        </Clausula>

        {global ? (
          <Clausula numero={proxima()} titulo="Preço">
            <p>
              O preço global é de {valorExtenso(data.preco)}, fixo e sem reajuste, e inclui materiais, mão de obra, encargos trabalhistas, projetos, administração e honorários técnicos.
            </p>
            <p>Não estão incluídos e cabem ao CONTRATANTE: o terreno, as taxas e emolumentos do contrato de financiamento, o ITBI, os juros e encargos do financiamento e {despesas}.</p>
          </Clausula>
        ) : (
          <Clausula numero={proxima()} titulo="Custo e taxa de administração">
            <p>
              O custo estimado da obra (materiais, mão de obra e encargos) é de {valorExtenso(data.custoObra)}, pago pelo CONTRATANTE pelo custo real, comprovado por notas fiscais e recibos. Custos acima do estimado dependem de aprovação prévia e por escrito do CONTRATANTE.
            </p>
            <p>
              A CONTRATADA receberá taxa de administração de {pct(data.taxaAdministracao)} sobre o custo da obra, estimada em {valorExtenso(data.remuneracao)}, que remunera projetos, administração e honorários técnicos{data.vender ? "" : ", incluído o lucro da CONTRATADA"}.
            </p>
            <p>Cabem também ao CONTRATANTE: o terreno, as taxas e emolumentos do contrato de financiamento, o ITBI, os juros e encargos do financiamento e {despesas}.</p>
          </Clausula>
        )}

        <Clausula numero={proxima()} titulo="Pagamento">
          <p>
            Os pagamentos seguem o cronograma de liberações do financiamento contratado com a Caixa Econômica Federal{data.usaFgts ? ", com uso do FGTS" : ""}, conforme o Anexo III:
          </p>
          {global ? (
            <ol className="list-[lower-alpha] space-y-1 pl-6">
              <li>{BRL.format(data.parcelas[0]?.valor ?? 0)} no início, antes da execução, correspondente ao 1º mês de obra;</li>
              <li>após cada medição atestada pela Caixa, a parcela correspondente ao mês seguinte;</li>
              {data.retencaoValor > 0.005 && <li>{BRL.format(data.retencaoValor)} ({pct(dados.retencao)} do preço) retidos até o habite-se e a averbação da construção, pagos com a última liberação.</li>}
            </ol>
          ) : (
            <ol className="list-[lower-alpha] space-y-1 pl-6">
              <li>os recursos da obra serão depositados em conta da obra, usada só para pagar materiais e mão de obra, com prestação de contas mensal;</li>
              <li>antes do início, o CONTRATANTE deposita {BRL.format(data.parcelas[0]?.valor ?? 0)}, custo estimado do 1º mês;</li>
              <li>após cada medição atestada pela Caixa, a liberação e o complemento do CONTRATANTE cobrem o custo do mês seguinte, e a taxa de administração é paga na proporção liberada.</li>
            </ol>
          )}
          <p>O atraso de liberação pelo agente financeiro não caracteriza inadimplência do CONTRATANTE e prorroga o prazo da obra pelo mesmo período.</p>
        </Clausula>

        <Clausula numero={proxima()} titulo="Prazo">
          <p>
            A obra será concluída em {data.prazoMeses} meses contados da assinatura do contrato de financiamento, conforme o cronograma físico-financeiro aprovado pela Caixa (Anexo II).
          </p>
        </Clausula>

        <Clausula numero={proxima()} titulo="Obrigações da contratada">
          <p>
            Executar a obra conforme projeto, memorial e normas técnicas; providenciar ART/RRT, alvará e habite-se; responder pela mão de obra, encargos e segurança do trabalho; manter a obra limpa e segura; atender às vistorias do agente financeiro{global ? "" : "; e prestar contas mensalmente dos gastos da conta da obra"}.
          </p>
        </Clausula>

        <Clausula numero={proxima()} titulo="Obrigações do contratante">
          <p>
            Fornecer os documentos exigidos pelo agente financeiro; efetuar os pagamentos nas datas previstas; pagar os encargos do financiamento; e não alterar o projeto sem aditivo escrito.
          </p>
        </Clausula>

        <Clausula numero={proxima()} titulo="Alterações">
          <p>Qualquer modificação de projeto, acabamento ou acréscimo de serviço será feita por aditivo escrito, com o novo preço e o novo prazo.</p>
        </Clausula>

        <Clausula numero={proxima()} titulo="Atraso">
          <p>
            O atraso injustificado na entrega sujeita a CONTRATADA à multa de {pct(dados.multaAtraso)} do {global ? "preço" : "custo estimado"} por mês, limitada a 10%, salvo caso fortuito, força maior ou atraso de liberação do agente financeiro.
          </p>
        </Clausula>

        <Clausula numero={proxima()} titulo="Garantia">
          <p>
            A CONTRATADA responde pela solidez e segurança da obra por 5 anos (art. 618 do Código Civil) e por defeitos de acabamento e instalações por {dados.garantiaAcabamentoMeses} meses, contados da entrega.
          </p>
        </Clausula>

        <Clausula numero={proxima()} titulo="Rescisão">
          <p>
            O descumprimento de qualquer cláusula, não sanado em 15 dias após notificação, permite a rescisão. Os valores são acertados pelo que foi executado e medido, descontadas as multas devidas.
          </p>
        </Clausula>

        <Clausula numero={proxima()} titulo="Foro">
          <p>
            Fica eleito o foro da comarca de {vazio(dados.foro || dados.imovel.municipio, "comarca do imóvel")} para resolver questões deste contrato.
            {data.usaFgts && " Por envolver recursos do FGTS, este contrato será registrado no Cartório de Registro de Títulos e Documentos."}
          </p>
        </Clausula>

        <section className="break-inside-avoid">
          <p className="text-sm text-zinc-700">{municipio}, {new Date(dados.aprovadoEm || Date.now()).toLocaleDateString("pt-BR", { day: "numeric", month: "long", year: "numeric" })}.</p>
          <div className="grid gap-6 sm:grid-cols-2">
            <Assinatura nome={contratante} papel="Contratante" />
            {c.conjuge.trim() && <Assinatura nome={c.conjuge.trim()} papel="Cônjuge do contratante" />}
            <Assinatura nome={contratada} papel="Contratada" />
            <Assinatura nome="Testemunha 1" papel="Nome e CPF" />
            <Assinatura nome="Testemunha 2" papel="Nome e CPF" />
          </div>
        </section>

        <section className="break-before-page space-y-3 border-t border-zinc-200 pt-6">
          <h2 className="text-sm font-bold uppercase tracking-wide">Anexo I · Memorial descritivo (resumo)</h2>
          <ul className="list-disc space-y-1 pl-6 text-sm text-zinc-700">
            <li>Residência com {NUMBER.format(data.area)} m² de área construída, padrão de acabamento {data.padrao}.</li>
            {data.itensInclusos.length > 0 && <li>Itens inclusos: {data.itensInclusos.join(", ")}.</li>}
            <li>Especificação de materiais, acabamentos e instalações conforme projeto aprovado e memorial técnico entregue ao agente financeiro.</li>
          </ul>
        </section>

        {data.etapas.length > 0 && (
          <section className="break-inside-avoid space-y-3">
            <h2 className="text-sm font-bold uppercase tracking-wide">Anexo II · Orçamento por etapas</h2>
            <table className="w-full text-sm">
              <thead><tr className="border-b border-zinc-300 text-left text-xs text-zinc-500"><th className="py-1.5">Etapa</th><th className="py-1.5 text-right">%</th><th className="py-1.5 text-right">Custo</th></tr></thead>
              <tbody>
                {data.etapas.map((e) => (
                  <tr key={e.nome} className="border-b border-zinc-100"><td className="py-1.5">{e.nome}</td><td className="py-1.5 text-right">{pct(e.percentual)}</td><td className="py-1.5 text-right">{BRL.format(e.valor)}</td></tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        <section className="break-inside-avoid space-y-3">
          <h2 className="text-sm font-bold uppercase tracking-wide">Anexo III · Cronograma de pagamentos</h2>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-sm">
              <thead>
                <tr className="border-b border-zinc-300 text-left text-xs text-zinc-500">
                  <th className="py-1.5">Quando</th>
                  <th className="py-1.5 text-right">{global ? "Parcela" : "Depósito na conta da obra"}</th>
                  <th className="py-1.5 text-right">Liberação do banco</th>
                  {data.usaFgts && <th className="py-1.5 text-right">FGTS</th>}
                  <th className="py-1.5 text-right">Recursos próprios</th>
                </tr>
              </thead>
              <tbody>
                {data.parcelas.map((p) => (
                  <tr key={p.quando} className="border-b border-zinc-100">
                    <td className="py-1.5">{p.quando}</td>
                    <td className="py-1.5 text-right font-semibold">{BRL.format(p.valor)}</td>
                    <td className="py-1.5 text-right">{BRL.format(p.banco)}</td>
                    {data.usaFgts && <td className="py-1.5 text-right">{BRL.format(p.fgts)}</td>}
                    <td className="py-1.5 text-right">{p.proprio > 0.005 ? BRL.format(p.proprio) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-zinc-500">
            {global
              ? `A CONTRATADA recebe sempre o mês seguinte adiantado; cada parcela inclui ${pct(data.parteRemuneracao * 100)} de remuneração (projetos, administração, honorários e lucro previsto), na mesma proporção.`
              : "Os depósitos cobrem o custo do mês seguinte; quando a liberação passa da parcela, a diferença fica na conta da obra para os meses seguintes."}
            {data.caixaExtra > 0.5 && ` Nos primeiros meses o CONTRATANTE adianta até ${BRL.format(data.caixaExtra)} além da entrada, que volta com as liberações seguintes.`}
          </p>
          {!global && data.parcelasTaxa.length > 0 && (
            <table className="w-full text-sm">
              <thead><tr className="border-b border-zinc-300 text-left text-xs text-zinc-500"><th className="py-1.5">Taxa de administração</th><th className="py-1.5 text-right">%</th><th className="py-1.5 text-right">Valor</th></tr></thead>
              <tbody>
                {data.parcelasTaxa.map((p) => (
                  <tr key={p.quando} className="border-b border-zinc-100"><td className="py-1.5">{p.quando}</td><td className="py-1.5 text-right">{pct(p.percentual)}</td><td className="py-1.5 text-right">{BRL.format(p.valor)}</td></tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </article>
    </div>
  );
}
