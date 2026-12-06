import { useEffect, useState, type ReactNode } from "react";
import { FileSignature, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NumericInput } from "@/components/app/NumericInput";
import { ContratoObra } from "@/components/app/ContratoObra";
import { supabase } from "@/integrations/supabase/client";
import type { Json, Tables } from "@/integrations/supabase/types";
import { CONTRATO_PADRAO, dadosContratoSalvos, montarContrato, podeGerarContrato, type DadosConstrutor, type DadosContrato } from "@/lib/contrato";

// Aba do contrato: os dados pessoais só são pedidos depois que a proposta é aprovada. Ficam salvos na simulação
// (contratante, imóvel e cláusulas) e no perfil do construtor (CPF/CNPJ e endereço), como o WhatsApp e o registro.

function Campo({ rotulo, children, largo = false }: { rotulo: string; children: ReactNode; largo?: boolean }) {
  return (
    <div className={largo ? "sm:col-span-2" : ""}>
      <Label>{rotulo}</Label>
      <div className="mt-2">{children}</div>
    </div>
  );
}

export function ContratoAba({ item, onSalvo }: { item: Tables<"simulacoes">; onSalvo: (item: Tables<"simulacoes">) => void }) {
  const salvos = dadosContratoSalvos(item);
  const vender = item.objetivo === "vender";
  const [editando, setEditando] = useState(false);
  const [dados, setDados] = useState<DadosContrato>(salvos ?? { ...CONTRATO_PADRAO, aprovadoEm: "" });
  const [construtor, setConstrutor] = useState<DadosConstrutor>({ nome: "", documento: "", endereco: "", registro: "" });
  const [erro, setErro] = useState("");
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    supabase.auth.getUser().then(async ({ data: u }) => {
      if (!u.user) return;
      const meta = u.user.user_metadata ?? {};
      const { data: perfil } = await supabase.from("profiles").select("nome").eq("id", u.user.id).single();
      setConstrutor({
        nome: String(meta["razaoSocial"] ?? "") || perfil?.nome || "",
        documento: String(meta["documento"] ?? ""),
        endereco: String(meta["endereco"] ?? ""),
        registro: String(meta["registro"] ?? ""),
      });
    });
  }, []);

  if (!podeGerarContrato(item)) {
    return (
      <p className="rounded-lg border p-5 text-sm text-muted-foreground">
        {vender ? "O contrato existe só quando há investidor: sem ele, o próprio construtor financia em seu nome." : "Esta simulação foi salva com uma versão anterior do cálculo. Abra em Editar e salve de novo para gerar o contrato."}
      </p>
    );
  }

  const contrato = salvos && !editando ? montarContrato(item, salvos, construtor) : null;
  const contratante = vender ? "investidor" : "cliente";
  const mudar = <K extends keyof DadosContrato>(chave: K, valor: DadosContrato[K]) => setDados((d) => ({ ...d, [chave]: valor }));
  const mudarPessoa = (chave: keyof DadosContrato["contratante"], valor: string) => setDados((d) => ({ ...d, contratante: { ...d.contratante, [chave]: valor } }));
  const mudarImovel = (chave: keyof DadosContrato["imovel"], valor: string) => setDados((d) => ({ ...d, imovel: { ...d.imovel, [chave]: valor } }));
  const texto = (valor: string, set: (v: string) => void, placeholder = "") => <Input className="h-11" value={valor} placeholder={placeholder} onChange={(e) => set(e.target.value)} />;

  async function salvar() {
    setErro("");
    if (!dados.contratante.nome.trim() || !dados.contratante.cpf.trim()) return setErro(`Informe o nome e o CPF do ${contratante}.`);
    if (!dados.imovel.endereco.trim() || !dados.imovel.municipio.trim()) return setErro("Informe o endereço e o município do lote.");
    setSalvando(true);
    const contratoSalvo: DadosContrato = { ...dados, aprovadoEm: dados.aprovadoEm || new Date().toISOString() };
    const resultado = { ...(item.resultado as Record<string, unknown>), contrato: contratoSalvo } as unknown as { [chave: string]: Json };
    const [{ error }, perfil] = await Promise.all([
      supabase.from("simulacoes").update({ resultado }).eq("id", item.id),
      supabase.auth.updateUser({ data: { razaoSocial: construtor.nome.trim(), documento: construtor.documento.trim(), endereco: construtor.endereco.trim(), registro: construtor.registro.trim() } }),
    ]);
    setSalvando(false);
    if (error || perfil.error) return setErro("Não foi possível salvar. Tente de novo.");
    setDados(contratoSalvo);
    setEditando(false);
    onSalvo({ ...item, resultado });
  }

  if (contrato) {
    return (
      <div>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
          <p className="text-sm text-muted-foreground">Minuta preenchida com a simulação. Revise com um advogado antes de enviar para assinatura.</p>
          <Button type="button" variant="outline" onClick={() => { setDados(salvos ?? dados); setEditando(true); }}>
            <Pencil />
            Editar dados do contrato
          </Button>
        </div>
        <ContratoObra data={contrato} />
      </div>
    );
  }

  return (
    <section className="rounded-lg border p-5 print:hidden">
      <div className="flex items-start gap-3">
        <FileSignature className="mt-0.5 size-5 text-primary" />
        <div>
          <h2 className="font-semibold">{salvos ? "Dados do contrato" : "Proposta aprovada? Gere o contrato"}</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Preço, pagamento e prazo vêm da simulação. Informe só os dados do {contratante}, do lote e das cláusulas.
          </p>
        </div>
      </div>

      <div className="mt-5">
        <Label>Modalidade</Label>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {([["global", "Empreitada global", "Preço fechado, com materiais e mão de obra"], ["administracao", "Administração", "Custo real + taxa de administração"]] as const).map(([valor, rotulo, ajuda]) => (
            <Button key={valor} type="button" variant={dados.modalidade === valor ? "default" : "outline"} className="h-auto flex-col items-start whitespace-normal py-2.5 text-left" onClick={() => mudar("modalidade", valor)}>
              <span>{rotulo}</span>
              <span className="text-xs font-normal opacity-80">{ajuda}</span>
            </Button>
          ))}
        </div>
      </div>

      <h3 className="mt-6 text-sm font-semibold">{vender ? "Investidor (contratante)" : "Cliente (contratante)"}</h3>
      <div className="mt-3 grid gap-4 sm:grid-cols-2">
        <Campo rotulo="Nome completo">{texto(dados.contratante.nome, (v) => mudarPessoa("nome", v))}</Campo>
        <Campo rotulo="CPF">{texto(dados.contratante.cpf, (v) => mudarPessoa("cpf", v), "000.000.000-00")}</Campo>
        <Campo rotulo="RG (opcional)">{texto(dados.contratante.rg, (v) => mudarPessoa("rg", v))}</Campo>
        <Campo rotulo="Estado civil">{texto(dados.contratante.estadoCivil, (v) => mudarPessoa("estadoCivil", v), "casado(a), solteiro(a)...")}</Campo>
        <Campo rotulo="Profissão">{texto(dados.contratante.profissao, (v) => mudarPessoa("profissao", v))}</Campo>
        <Campo rotulo="Cônjuge (opcional)">{texto(dados.contratante.conjuge, (v) => mudarPessoa("conjuge", v), "nome e CPF")}</Campo>
        <Campo rotulo="Endereço" largo>{texto(dados.contratante.endereco, (v) => mudarPessoa("endereco", v))}</Campo>
      </div>

      <h3 className="mt-6 text-sm font-semibold">Lote</h3>
      <div className="mt-3 grid gap-4 sm:grid-cols-2">
        <Campo rotulo="Endereço do lote" largo>{texto(dados.imovel.endereco, (v) => mudarImovel("endereco", v))}</Campo>
        <Campo rotulo="Matrícula">{texto(dados.imovel.matricula, (v) => mudarImovel("matricula", v))}</Campo>
        <Campo rotulo="Cartório de Registro de Imóveis">{texto(dados.imovel.cartorio, (v) => mudarImovel("cartorio", v), "1º Ofício de...")}</Campo>
        <Campo rotulo="Município">{texto(dados.imovel.municipio, (v) => mudarImovel("municipio", v))}</Campo>
        <Campo rotulo="Foro (comarca)">{texto(dados.foro, (v) => mudar("foro", v), "em branco = município do lote")}</Campo>
      </div>

      <h3 className="mt-6 text-sm font-semibold">Cláusulas</h3>
      <div className="mt-3 grid gap-4 sm:grid-cols-3">
        <Campo rotulo="Multa por mês de atraso (% do preço)"><NumericInput className="h-11" value={dados.multaAtraso} decimals={2} onValueChange={(v) => mudar("multaAtraso", v)} /></Campo>
        <Campo rotulo="Garantia de acabamento (meses)"><NumericInput className="h-11" value={dados.garantiaAcabamentoMeses} decimals={0} monetary={false} onValueChange={(v) => mudar("garantiaAcabamentoMeses", v)} /></Campo>
        {dados.modalidade === "global" && <Campo rotulo="Retenção até a averbação (%)"><NumericInput className="h-11" value={dados.retencao} decimals={2} onValueChange={(v) => mudar("retencao", v)} /></Campo>}
      </div>

      <h3 className="mt-6 text-sm font-semibold">Construtor (contratada) · fica salvo no seu perfil</h3>
      <div className="mt-3 grid gap-4 sm:grid-cols-2">
        <Campo rotulo="Nome ou razão social">{texto(construtor.nome, (v) => setConstrutor((c) => ({ ...c, nome: v })))}</Campo>
        <Campo rotulo="CPF ou CNPJ">{texto(construtor.documento, (v) => setConstrutor((c) => ({ ...c, documento: v })))}</Campo>
        <Campo rotulo="Registro profissional">{texto(construtor.registro, (v) => setConstrutor((c) => ({ ...c, registro: v })), "CREA-CE 123456")}</Campo>
        <Campo rotulo="Endereço">{texto(construtor.endereco, (v) => setConstrutor((c) => ({ ...c, endereco: v })))}</Campo>
      </div>

      {erro && <p role="alert" className="mt-4 text-sm text-destructive">{erro}</p>}
      <div className="mt-6 flex flex-wrap gap-2">
        <Button type="button" onClick={salvar} disabled={salvando}>{salvando ? "Salvando..." : "Gerar contrato"}</Button>
        {salvos && <Button type="button" variant="ghost" onClick={() => setEditando(false)}>Cancelar</Button>}
      </div>
      <p className="mt-3 text-xs text-muted-foreground">Os dados pessoais ficam só nesta simulação, visíveis apenas para você.</p>
    </section>
  );
}
