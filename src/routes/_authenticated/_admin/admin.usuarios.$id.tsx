import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, Calculator, CreditCard, Eye, UserRound } from "lucide-react";
import { AppShell } from "@/components/app/AppShell";
import { AvisoParcial, ContatoWhatsApp, dataCurta, dataHora, haQuanto, SeloSituacao } from "@/components/app/AdminUi";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { fichaUsuario, updateUserAccess } from "@/lib/admin.functions";
import { rotuloEvento, SITUACAO, type MarcoLinha } from "@/lib/admin-usuarios";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/_admin/admin/usuarios/$id")({
  head: () => ({
    meta: [
      { title: "Ficha do usuário | Sinal Verde da Obra" },
      { name: "description", content: "Contato, acesso, histórico e simulações de um usuário." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Ficha,
});

type Dados = Awaited<ReturnType<typeof fichaUsuario>>;

function Linha({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-4 border-b py-2.5 text-sm last:border-0">
      <span className="text-muted-foreground">{rotulo}</span>
      <span className="text-right font-medium">{children}</span>
    </div>
  );
}

const ICONE: Record<MarcoLinha["tipo"], typeof UserRound> = { conta: UserRound, hotmart: CreditCard, simulacao: Calculator };

function Ficha() {
  const { id } = Route.useParams();
  const buscar = useServerFn(fichaUsuario);
  const atualizar = useServerFn(updateUserAccess);
  const [dados, setDados] = useState<Dados | null>(null);
  const [erro, setErro] = useState("");
  const [msg, setMsg] = useState("");

  async function carregar() {
    try {
      setDados(await buscar({ data: { userId: id } }));
    } catch {
      setErro("Não foi possível carregar este usuário.");
    }
  }
  useEffect(() => {
    carregar();
  }, [id]);

  async function alternarAtivo() {
    if (!dados) return;
    try {
      await atualizar({ data: { userId: id, ativo: !dados.usuario.ativo } });
      setMsg(dados.usuario.ativo ? "Acesso desativado." : "Acesso ativado.");
      carregar();
    } catch {
      setMsg("Não foi possível alterar este acesso.");
    }
  }

  const u = dados?.usuario;
  return (
    <AppShell>
      <Button asChild variant="ghost">
        <Link to="/admin/usuarios">
          <ArrowLeft />
          Usuários
        </Link>
      </Button>
      {erro && <p className="mt-6 text-sm text-destructive">{erro}</p>}
      {!u && !erro && <div className="mt-6 h-52 animate-pulse rounded-lg bg-muted" />}
      {u && dados && (
        <>
          <div className="mt-5 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="text-3xl font-bold">{u.nome || "Sem nome"}</h1>
              <p className="mt-1 text-muted-foreground">{u.email}</p>
            </div>
            <div className="flex items-center gap-2">
              <SeloSituacao situacao={u.situacao} />
              {!u.admin && (
                <Button size="sm" variant="outline" onClick={alternarAtivo}>
                  {u.ativo ? "Desativar acesso" : "Ativar acesso"}
                </Button>
              )}
            </div>
          </div>
          {msg && <p className="mt-3 text-sm text-primary">{msg}</p>}
          <AvisoParcial texto={dados.parcial} />

          <div className="mt-6 grid gap-4 lg:grid-cols-2">
            <Card>
              <CardContent className="p-5">
                <h2 className="font-semibold">Contato</h2>
                <div className="mt-3">
                  <Linha rotulo="E-mail"><a href={`mailto:${u.email}`} className="text-primary hover:underline">{u.email}</a></Linha>
                  <Linha rotulo="WhatsApp"><ContatoWhatsApp telefone={u.telefone} nome={u.nome} /></Linha>
                  <Linha rotulo="Empresa">{u.empresa ?? "—"}</Linha>
                  <Linha rotulo="Registro (CREA/CAU)">{u.registro ?? "—"}</Linha>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-5">
                <h2 className="font-semibold">Acesso</h2>
                <div className="mt-3">
                  <Linha rotulo="Situação">{SITUACAO[u.situacao].ajuda}</Linha>
                  <Linha rotulo="Compra na Hotmart">
                    {dados.comprador ? `${rotuloEvento(dados.comprador.ultimoEvento)}${dados.comprador.transacao ? ` · ${dados.comprador.transacao}` : ""}` : dados.parcial ? "—" : "Nenhuma com este e-mail"}
                  </Linha>
                  <Linha rotulo="Cadastro">{dataCurta(u.criadoEm)}</Linha>
                  <Linha rotulo="E-mail confirmado">{u.emailConfirmadoEm ? dataCurta(u.emailConfirmadoEm) : dados.parcial ? "—" : "Ainda não"}</Linha>
                  <Linha rotulo="Último acesso">{u.ultimoAcesso ? `${dataHora(u.ultimoAcesso)} (${haQuanto(u.ultimoAcesso)})` : dados.parcial ? "—" : "Nunca entrou"}</Linha>
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_1.2fr]">
            <section>
              <h2 className="text-xl font-semibold">Linha do tempo</h2>
              <ol className="mt-4 space-y-0">
                {dados.linha.map((m, i) => {
                  const Icone = ICONE[m.tipo];
                  return (
                    <li key={i} className="relative flex gap-3 pb-5 last:pb-0">
                      {i < dados.linha.length - 1 && <span className="absolute left-[15px] top-8 h-[calc(100%-2rem)] w-px bg-border" />}
                      <span className={cn("grid size-8 shrink-0 place-items-center rounded-full border", m.tipo === "hotmart" ? "border-secondary/40 text-secondary" : m.tipo === "simulacao" ? "border-primary/40 text-primary" : "text-muted-foreground")}>
                        <Icone className="size-4" />
                      </span>
                      <div className="min-w-0 pt-0.5">
                        <p className="text-sm font-medium">{m.titulo}</p>
                        <p className="text-xs text-muted-foreground">
                          {dataHora(m.quando)}
                          {m.detalhe ? ` · ${m.detalhe}` : ""}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </section>

            <section>
              <h2 className="text-xl font-semibold">Simulações ({dados.simulacoes.length})</h2>
              <div className="mt-4 grid gap-3">
                {dados.simulacoes.length ? (
                  dados.simulacoes.map((s) => (
                    <Card key={s.id}>
                      <CardContent className="flex items-center justify-between gap-3 p-4">
                        <div className="min-w-0">
                          <p className="truncate font-medium">{s.nome}</p>
                          <p className="mt-1 text-xs text-muted-foreground">
                            {s.objetivo === "vender" ? "Construir para vender" : "Construir para morar"}
                            {s.estado ? ` · ${s.estado}` : ""} · alterada em {dataCurta(s.atualizadoEm)}
                          </p>
                        </div>
                        <Button asChild size="sm" variant="outline">
                          <Link to="/simulacao/$id" params={{ id: s.id }} search={{}}>
                            <Eye />
                            Ver
                          </Link>
                        </Button>
                      </CardContent>
                    </Card>
                  ))
                ) : (
                  <p className="text-sm text-muted-foreground">Este usuário ainda não criou simulações.</p>
                )}
              </div>
            </section>
          </div>
        </>
      )}
    </AppShell>
  );
}
