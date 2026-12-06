import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { ChevronLeft, ChevronRight, Download, Search, Shield, Trash2, UserRound } from "lucide-react";
import { AppShell } from "@/components/app/AppShell";
import { AvisoParcial, baixarArquivo, ContatoWhatsApp, dataCurta, haQuanto, SeloSituacao } from "@/components/app/AdminUi";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { deleteUser, listarUsuarios, updateUserAccess } from "@/lib/admin.functions";
import { csvUsuarios, semAcento, SITUACAO, type Situacao, type UsuarioAdmin } from "@/lib/admin-usuarios";

export const Route = createFileRoute("/_authenticated/_admin/admin/usuarios/")({
  head: () => ({
    meta: [
      { title: "Usuários | Sinal Verde da Obra" },
      { name: "description", content: "Gerencie usuários, acessos e contatos." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Usuarios,
});

const POR_PAGINA = 25;

function Usuarios() {
  const listar = useServerFn(listarUsuarios);
  const atualizar = useServerFn(updateUserAccess);
  const excluir = useServerFn(deleteUser);
  const [usuarios, setUsuarios] = useState<UsuarioAdmin[] | null>(null);
  const [parcial, setParcial] = useState<string | null>(null);
  const [busca, setBusca] = useState("");
  const [filtro, setFiltro] = useState<Situacao | "todos">("todos");
  const [pagina, setPagina] = useState(0);
  const [msg, setMsg] = useState("");

  async function carregar() {
    try {
      const r = await listar();
      setUsuarios(r.usuarios);
      setParcial(r.parcial);
    } catch {
      setUsuarios([]);
      setMsg("Não foi possível carregar os usuários.");
    }
  }
  useEffect(() => {
    carregar();
  }, []);

  const contagem = useMemo(() => {
    const c = new Map<Situacao, number>();
    for (const u of usuarios ?? []) c.set(u.situacao, (c.get(u.situacao) ?? 0) + 1);
    return c;
  }, [usuarios]);

  const filtrados = useMemo(() => {
    const termo = semAcento(busca.trim());
    return (usuarios ?? []).filter(
      (u) => (filtro === "todos" || u.situacao === filtro) && (!termo || semAcento(`${u.nome} ${u.email} ${u.empresa ?? ""} ${u.telefone ?? ""}`).includes(termo)),
    );
  }, [usuarios, busca, filtro]);
  useEffect(() => setPagina(0), [busca, filtro]);
  const paginas = Math.max(Math.ceil(filtrados.length / POR_PAGINA), 1);
  const visiveis = filtrados.slice(pagina * POR_PAGINA, (pagina + 1) * POR_PAGINA);

  async function acesso(userId: string, dados: { role?: "admin" | "user"; ativo?: boolean }) {
    try {
      await atualizar({ data: { userId, ...dados } });
      setMsg("Acesso atualizado.");
      carregar();
    } catch {
      setMsg("Não foi possível alterar este acesso.");
    }
  }
  async function remover(u: UsuarioAdmin) {
    if (!confirm(`Excluir permanentemente ${u.nome || u.email} e todas as simulações?`)) return;
    try {
      await excluir({ data: { userId: u.id } });
      setMsg("Usuário excluído.");
      carregar();
    } catch {
      setMsg("Não foi possível excluir este usuário.");
    }
  }

  return (
    <AppShell>
      <p className="text-sm font-semibold text-secondary">ADMINISTRAÇÃO</p>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">Usuários</h1>
          <p className="mt-1 text-sm text-muted-foreground">{usuarios ? `${usuarios.length} contas · ${contagem.get("compra") ?? 0} com compra ativa` : "Carregando..."}</p>
        </div>
        <Button variant="outline" disabled={!filtrados.length} onClick={() => baixarArquivo(`usuarios-${new Date().toISOString().slice(0, 10)}.csv`, csvUsuarios(filtrados))}>
          <Download />
          Exportar CSV
        </Button>
      </div>
      <AvisoParcial texto={parcial} />

      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-3 size-4 text-muted-foreground" />
          <Input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar por nome, e-mail, empresa ou telefone" className="pl-9" />
        </div>
        <select value={filtro} onChange={(e) => setFiltro(e.target.value as Situacao | "todos")} className="h-9 rounded-md border bg-background px-3 text-sm" aria-label="Filtrar por situação">
          <option value="todos">Todas as situações ({usuarios?.length ?? 0})</option>
          {(Object.keys(SITUACAO) as Situacao[]).map((s) => (
            <option key={s} value={s}>
              {SITUACAO[s].rotulo} ({contagem.get(s) ?? 0})
            </option>
          ))}
        </select>
      </div>
      {msg && <p className="mt-4 text-sm text-primary">{msg}</p>}

      <div className="mt-5 overflow-x-auto rounded-lg border">
        <table className="w-full min-w-[960px] text-left text-sm">
          <thead className="bg-muted/50 text-xs text-muted-foreground">
            <tr>
              <th className="p-4">Usuário</th>
              <th>WhatsApp</th>
              <th>Situação</th>
              <th className="text-center">Simulações</th>
              <th>Último acesso</th>
              <th>Cadastro</th>
              <th className="pr-4 text-right">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {usuarios === null && (
              <tr>
                <td colSpan={7} className="p-6 text-center text-muted-foreground">Carregando...</td>
              </tr>
            )}
            {usuarios !== null && !visiveis.length && (
              <tr>
                <td colSpan={7} className="p-6 text-center text-muted-foreground">Nenhum usuário encontrado.</td>
              </tr>
            )}
            {visiveis.map((u) => (
              <tr key={u.id} className="hover:bg-muted/30">
                <td className="p-4">
                  <Link to="/admin/usuarios/$id" params={{ id: u.id }} className="font-medium hover:underline">{u.nome || "Sem nome"}</Link>
                  <p className="text-xs text-muted-foreground">{u.email}</p>
                  {u.empresa && <p className="text-xs text-muted-foreground">{u.empresa}</p>}
                </td>
                <td><ContatoWhatsApp telefone={u.telefone} nome={u.nome} /></td>
                <td><SeloSituacao situacao={u.situacao} /></td>
                <td className="text-center">{u.simulacoes || <span className="text-muted-foreground">0</span>}</td>
                <td title={u.ultimoAcesso ? new Date(u.ultimoAcesso).toLocaleString("pt-BR") : undefined} className="whitespace-nowrap text-muted-foreground">{u.ultimoAcesso === null && parcial ? "—" : haQuanto(u.ultimoAcesso)}</td>
                <td className="whitespace-nowrap text-muted-foreground">{dataCurta(u.criadoEm)}</td>
                <td>
                  <div className="flex justify-end gap-1 pr-3">
                    <Button size="sm" variant="ghost" onClick={() => acesso(u.id, { ativo: !u.ativo })}>{u.ativo ? "Desativar" : "Ativar"}</Button>
                    <Button size="icon" variant="ghost" title={u.admin ? "Tirar de admin" : "Tornar admin"} onClick={() => acesso(u.id, { role: u.admin ? "user" : "admin" })}>{u.admin ? <UserRound /> : <Shield />}</Button>
                    <Button size="icon" variant="ghost" title="Excluir" onClick={() => remover(u)}><Trash2 /></Button>
                    <Button asChild size="icon" variant="ghost">
                      <Link to="/admin/usuarios/$id" params={{ id: u.id }} aria-label="Ver ficha"><ChevronRight /></Link>
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {paginas > 1 && (
        <div className="mt-4 flex items-center justify-end gap-3 text-sm text-muted-foreground">
          <span>
            {pagina * POR_PAGINA + 1}–{Math.min((pagina + 1) * POR_PAGINA, filtrados.length)} de {filtrados.length}
          </span>
          <Button size="icon" variant="outline" disabled={pagina === 0} onClick={() => setPagina((p) => p - 1)} aria-label="Página anterior"><ChevronLeft /></Button>
          <Button size="icon" variant="outline" disabled={pagina >= paginas - 1} onClick={() => setPagina((p) => p + 1)} aria-label="Próxima página"><ChevronRight /></Button>
        </div>
      )}
    </AppShell>
  );
}
