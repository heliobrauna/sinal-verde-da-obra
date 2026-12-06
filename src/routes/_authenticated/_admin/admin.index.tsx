import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { AlertTriangle, Calculator, CalendarPlus, ChevronRight, CreditCard, MousePointerClick, UserCheck, UserRound, Users } from "lucide-react";
import { AppShell } from "@/components/app/AppShell";
import { AvisoParcial, dataHora } from "@/components/app/AdminUi";
import { Card, CardContent } from "@/components/ui/card";
import { painelAdmin } from "@/lib/admin.functions";
import type { Atividade, Painel, Semana } from "@/lib/admin-painel";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/_admin/admin/")({
  head: () => ({
    meta: [
      { title: "Administração | Sinal Verde da Obra" },
      { name: "description", content: "Indicadores gerais da plataforma." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Admin,
});

// Números gerais. Contas e simulações do admin ficam fora; das simulações entram só as datas.
function Admin() {
  const buscar = useServerFn(painelAdmin);
  const [painel, setPainel] = useState<(Painel & { parcial: string | null }) | null>(null);
  const [erro, setErro] = useState("");

  useEffect(() => {
    buscar()
      .then(setPainel)
      .catch(() => setErro("Não foi possível carregar a visão geral."));
  }, []);

  const n = painel?.numeros;
  const numeros = [
    { rotulo: "Usuários", valor: n?.usuarios, Icone: Users },
    { rotulo: "Com compra ativa", valor: painel && !painel.funil.length ? "—" : n?.comCompra, Icone: UserCheck },
    { rotulo: "Entraram nos últimos 7 dias", valor: n?.ativos7, Icone: MousePointerClick },
    { rotulo: "Contas novas em 30 dias", valor: n?.novos30, Icone: CalendarPlus },
    { rotulo: "Simulações", valor: n?.simulacoes, Icone: Calculator, extra: n ? `${n.simulacoes30} em 30 dias` : "" },
  ];

  return (
    <AppShell>
      <p className="text-sm font-semibold text-secondary">MODO ADMINISTRADOR</p>
      <h1 className="mt-2 text-3xl font-bold">Visão geral</h1>
      <p className="mt-1 text-sm text-muted-foreground">Sem contar as contas de administrador.</p>
      {erro && <p className="mt-4 text-sm text-destructive">{erro}</p>}
      <AvisoParcial texto={painel?.parcial ?? null} />

      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {numeros.map(({ rotulo, valor, Icone, extra }) => (
          <Card key={rotulo}>
            <CardContent className="p-5">
              <Icone className="size-5 text-secondary" />
              <p className="mt-5 text-sm text-muted-foreground">{rotulo}</p>
              <p className="mt-1 text-3xl font-bold tabular-nums">{valor ?? "…"}</p>
              {extra && <p className="mt-1 text-xs text-muted-foreground">{extra}</p>}
            </CardContent>
          </Card>
        ))}
      </div>

      {painel && painel.alertas.length > 0 && (
        <section className="mt-8">
          <h2 className="text-lg font-semibold">Precisa de atenção</h2>
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            {painel.alertas.map((a) => (
              <Link key={a.tipo} to={a.link} className="group flex items-start gap-4 rounded-lg border p-4 transition-colors hover:bg-muted/40">
                <span className="grid size-10 shrink-0 place-items-center rounded-md border border-secondary/30 bg-secondary/10 text-lg font-bold tabular-nums text-secondary">{a.quantidade}</span>
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1.5 font-medium">
                    <AlertTriangle className="size-4 text-secondary" aria-hidden />
                    {a.titulo}
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">{a.detalhe}</p>
                </div>
                <ChevronRight className="mt-2 size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden />
              </Link>
            ))}
          </div>
        </section>
      )}

      <div className="mt-8 grid gap-4 lg:grid-cols-2">
        <Card>
          <CardContent className="p-5">
            <BarrasSemanais titulo="Contas novas por semana" semanas={painel?.semanas} campo="contas" unidade={["conta", "contas"]} />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <BarrasSemanais titulo="Simulações criadas por semana" semanas={painel?.semanas} campo="simulacoes" unidade={["simulação", "simulações"]} />
          </CardContent>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_1.1fr]">
        <Card>
          <CardContent className="p-5">
            <h2 className="font-semibold">Da compra à primeira simulação</h2>
            <p className="mt-1 text-sm text-muted-foreground">Onde os compradores param pelo caminho.</p>
            {painel ? <Funil etapas={painel.funil} /> : <div className="mt-5 h-40 animate-pulse rounded-md bg-muted" />}
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <h2 className="font-semibold">Atividade recente</h2>
            {painel ? <ListaAtividade itens={painel.atividade} /> : <div className="mt-5 h-40 animate-pulse rounded-md bg-muted" />}
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}

// Uma série por gráfico: barras finas na cor primária, base na linha zero, rótulo a cada 2 semanas,
// dica ao passar o mouse e uma tabela para leitores de tela.
function BarrasSemanais({ titulo, semanas, campo, unidade }: { titulo: string; semanas: Semana[] | undefined; campo: "contas" | "simulacoes"; unidade: [string, string] }) {
  const total = semanas?.reduce((s, x) => s + x[campo], 0) ?? 0;
  const maximo = Math.max(...(semanas ?? []).map((x) => x[campo]), 1);
  const plural = (v: number) => `${v} ${v === 1 ? unidade[0] : unidade[1]}`;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-semibold">{titulo}</h2>
        <span className="text-sm text-muted-foreground">{semanas ? `${plural(total)} em 12 semanas` : ""}</span>
      </div>
      {!semanas ? (
        <div className="mt-5 h-40 animate-pulse rounded-md bg-muted" />
      ) : (
        <>
          <div className="relative mt-5 flex h-40 items-end gap-0.5 border-b" aria-hidden>
            <span className="absolute -top-1 left-0 text-[11px] tabular-nums text-muted-foreground">{maximo}</span>
            <span className="absolute inset-x-0 top-1.5 border-t border-dashed border-border" />
            {semanas.map((s, i) => (
              <div key={s.inicio} className="group relative flex h-full flex-1 items-end justify-center">
                <div
                  className={cn("w-full max-w-7 rounded-t-[4px] bg-primary transition-opacity group-hover:opacity-80", i === semanas.length - 1 && "bg-primary/60")}
                  style={{ height: s[campo] ? `${Math.max((s[campo] / maximo) * 92, 3)}%` : 0 }}
                />
                <div className="pointer-events-none absolute bottom-full z-10 mb-1 hidden whitespace-nowrap rounded-md border bg-popover px-2 py-1 text-xs text-popover-foreground shadow-md group-hover:block">
                  Semana de {s.rotulo}
                  {i === semanas.length - 1 ? " (atual)" : ""}: <strong className="tabular-nums">{plural(s[campo])}</strong>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-1.5 flex gap-0.5 text-[11px] tabular-nums text-muted-foreground" aria-hidden>
            {semanas.map((s, i) => (
              <span key={s.inicio} className="flex-1 text-center">{(semanas.length - 1 - i) % 2 === 0 ? s.rotulo : ""}</span>
            ))}
          </div>
          <table className="sr-only">
            <caption>{titulo}</caption>
            <thead>
              <tr><th>Semana</th><th>Quantidade</th></tr>
            </thead>
            <tbody>
              {semanas.map((s) => (
                <tr key={s.inicio}><td>{s.rotulo}</td><td>{s[campo]}</td></tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </div>
  );
}

function Funil({ etapas }: { etapas: Painel["funil"] }) {
  const topo = Math.max(etapas[0]?.valor ?? 0, 1);
  if (!etapas.length) return <p className="mt-5 text-sm text-muted-foreground">Sem os dados de compra da Hotmart neste ambiente.</p>;
  if (!etapas[0]?.valor) return <p className="mt-5 text-sm text-muted-foreground">Ainda não há compras registradas.</p>;
  return (
    <ol className="mt-5 space-y-3.5">
      {etapas.map((e, i) => {
        const pct = Math.round((e.valor / topo) * 100);
        const anterior = etapas[i - 1]?.valor;
        const perda = anterior ? anterior - e.valor : 0;
        return (
          <li key={e.rotulo} title={e.ajuda}>
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span>{e.rotulo}</span>
              <span className="tabular-nums">
                <strong>{e.valor}</strong>
                <span className="text-muted-foreground"> · {pct}%</span>
              </span>
            </div>
            <div className="mt-1.5 h-2.5 rounded-full bg-muted">
              <div className="h-full rounded-full bg-primary" style={{ width: e.valor ? `${Math.max(pct, 2)}%` : 0 }} />
            </div>
            {perda > 0 && <p className="mt-1 text-xs text-muted-foreground">{perda} {perda === 1 ? "ficou" : "ficaram"} na etapa anterior</p>}
          </li>
        );
      })}
    </ol>
  );
}

const ICONE_ATIVIDADE: Record<Atividade["tipo"], typeof UserRound> = { conta: UserRound, hotmart: CreditCard, simulacao: Calculator };

function ListaAtividade({ itens }: { itens: Atividade[] }) {
  if (!itens.length) return <p className="mt-5 text-sm text-muted-foreground">Nada por aqui ainda.</p>;
  return (
    <ul className="mt-3 divide-y">
      {itens.map((a, i) => {
        const Icone = ICONE_ATIVIDADE[a.tipo];
        const conteudo = (
          <>
            <Icone className={cn("size-4 shrink-0", a.tipo === "hotmart" ? "text-secondary" : a.tipo === "simulacao" ? "text-primary" : "text-muted-foreground")} aria-hidden />
            <span className="min-w-0 flex-1 truncate">
              <strong className="font-medium">{a.quem}</strong> <span className="text-muted-foreground">· {a.titulo}</span>
            </span>
            <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{dataHora(a.quando)}</span>
          </>
        );
        return (
          <li key={i}>
            {a.userId ? (
              <Link to="/admin/usuarios/$id" params={{ id: a.userId }} className="flex items-center gap-3 py-2.5 text-sm hover:underline">{conteudo}</Link>
            ) : (
              <div className="flex items-center gap-3 py-2.5 text-sm">{conteudo}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
