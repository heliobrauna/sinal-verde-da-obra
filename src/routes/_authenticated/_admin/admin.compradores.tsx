import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Download, Search } from "lucide-react";
import { AppShell } from "@/components/app/AppShell";
import { AvisoParcial, baixarArquivo, ContatoWhatsApp, dataHora } from "@/components/app/AdminUi";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { listarUsuarios } from "@/lib/admin.functions";
import { csvCompradores, rotuloEvento, semAcento, type CompradorSemConta } from "@/lib/admin-usuarios";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/_admin/admin/compradores")({
  head: () => ({
    meta: [
      { title: "Compradores sem conta | Sinal Verde da Obra" },
      { name: "description", content: "Quem comprou na Hotmart e ainda não criou a conta." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Compradores,
});

type Filtro = "liberados" | "outros" | "todos";

function Compradores() {
  const listar = useServerFn(listarUsuarios);
  const [lista, setLista] = useState<CompradorSemConta[] | null>(null);
  const [parcial, setParcial] = useState<string | null>(null);
  const [erro, setErro] = useState("");
  const [busca, setBusca] = useState("");
  const [filtro, setFiltro] = useState<Filtro>("liberados");

  useEffect(() => {
    listar()
      .then((r) => {
        setLista(r.semConta);
        setParcial(r.parcial);
      })
      .catch(() => {
        setLista([]);
        setErro("Não foi possível carregar os compradores.");
      });
  }, []);

  const liberados = (lista ?? []).filter((c) => c.liberado).length;
  const filtrados = useMemo(() => {
    const termo = semAcento(busca.trim());
    return (lista ?? []).filter(
      (c) =>
        (filtro === "todos" || (filtro === "liberados") === c.liberado) &&
        (!termo || semAcento(`${c.nome ?? ""} ${c.email} ${c.telefone ?? ""}`).includes(termo)),
    );
  }, [lista, busca, filtro]);

  const abas: [Filtro, string][] = [
    ["liberados", `Compraram (${liberados})`],
    ["outros", `Boleto, carrinho e reembolsos (${(lista?.length ?? 0) - liberados})`],
    ["todos", `Todos (${lista?.length ?? 0})`],
  ];

  return (
    <AppShell>
      <p className="text-sm font-semibold text-secondary">ADMINISTRAÇÃO</p>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">Compradores sem conta</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Quem aparece na Hotmart com um e-mail que ainda não tem conta no app. Quem comprou e não se cadastrou pode ter usado outro e-mail ou não achou o link: vale chamar.
          </p>
        </div>
        <Button variant="outline" disabled={!filtrados.length} onClick={() => baixarArquivo(`compradores-sem-conta-${new Date().toISOString().slice(0, 10)}.csv`, csvCompradores(filtrados))}>
          <Download />
          Exportar CSV
        </Button>
      </div>
      <AvisoParcial texto={parcial} />
      {erro && <p className="mt-4 text-sm text-destructive">{erro}</p>}

      <div className="mt-6 flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="inline-flex flex-wrap rounded-lg border p-1" role="tablist" aria-label="Filtrar compradores">
          {abas.map(([valor, rotulo]) => (
            <button
              key={valor}
              type="button"
              role="tab"
              aria-selected={filtro === valor}
              onClick={() => setFiltro(valor)}
              className={cn("rounded-md px-3 py-1.5 text-sm font-medium transition-colors", filtro === valor ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground")}
            >
              {rotulo}
            </button>
          ))}
        </div>
        <div className="relative flex-1">
          <Search className="absolute left-3 top-3 size-4 text-muted-foreground" />
          <Input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar por nome, e-mail ou telefone" className="pl-9" />
        </div>
      </div>

      <div className="mt-5 overflow-x-auto rounded-lg border">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="bg-muted/50 text-xs text-muted-foreground">
            <tr>
              <th className="p-4">Comprador</th>
              <th>WhatsApp</th>
              <th>Último aviso da Hotmart</th>
              <th className="pr-4">Quando</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {lista === null && (
              <tr>
                <td colSpan={4} className="p-6 text-center text-muted-foreground">Carregando...</td>
              </tr>
            )}
            {lista !== null && !filtrados.length && (
              <tr>
                <td colSpan={4} className="p-6 text-center text-muted-foreground">Ninguém nesta lista.</td>
              </tr>
            )}
            {filtrados.map((c) => (
              <tr key={c.email} className="hover:bg-muted/30">
                <td className="p-4">
                  <p className="font-medium">{c.nome ?? "Sem nome"}</p>
                  <a href={`mailto:${c.email}`} className="text-xs text-muted-foreground hover:underline">{c.email}</a>
                </td>
                <td><ContatoWhatsApp telefone={c.telefone} {...(c.nome ? { nome: c.nome } : {})} /></td>
                <td>
                  <span className={c.liberado ? "text-primary" : "text-muted-foreground"}>{rotuloEvento(c.ultimoEvento) || "—"}</span>
                </td>
                <td className="whitespace-nowrap pr-4 text-muted-foreground">{dataHora(c.atualizadoEm)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-muted-foreground">Nome e WhatsApp chegam nos avisos da Hotmart recebidos depois da ativação do histórico; compras anteriores mostram só o e-mail.</p>
    </AppShell>
  );
}
