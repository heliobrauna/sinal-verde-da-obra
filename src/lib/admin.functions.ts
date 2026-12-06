import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware'
import { linhaDoTempo, montarUsuarios, type CompradorBase, type EventoBase, type LoginBase, type PerfilBase, type SimulacaoBase } from '@/lib/admin-usuarios'

async function ensureAdmin(context: { supabase: any; userId: string }) {
  const { data, error } = await context.supabase.from('user_roles').select('role').eq('user_id', context.userId)
  if (error || !data?.some((row: { role: string }) => row.role === 'admin')) throw new Error('Acesso negado')
}

export const updateUserAccess = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .validator((data) => z.object({ userId: z.string().uuid(), role: z.enum(['admin','user']).optional(), ativo: z.boolean().optional() }).parse(data))
  .handler(async ({ data, context }) => {
    await ensureAdmin(context)
    if (data.userId === context.userId && (data.role === 'user' || data.ativo === false)) throw new Error('Você não pode remover o próprio acesso administrativo.')
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server')
    if (data.role) {
      const { error: removeError } = await supabaseAdmin.from('user_roles').delete().eq('user_id', data.userId)
      if (removeError) throw removeError
      const { error: roleError } = await supabaseAdmin.from('user_roles').insert({ user_id: data.userId, role: data.role })
      if (roleError) throw roleError
    }
    if (data.ativo !== undefined) {
      const { error } = await supabaseAdmin.from('profiles').update({ ativo: data.ativo }).eq('id', data.userId)
      if (error) throw error
    }
    return { ok: true }
  })

export const deleteUser = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .validator((data) => z.object({ userId: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    await ensureAdmin(context)
    if (data.userId === context.userId) throw new Error('Você não pode excluir a própria conta administrativa.')
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server')
    const { error } = await supabaseAdmin.auth.admin.deleteUser(data.userId)
    if (error) throw error
    return { ok: true }
  })

// Painel de usuários. Perfil, papel e simulações vêm pelo login do admin (RLS libera para admin); compra na
// Hotmart, histórico e dados do login (último acesso, WhatsApp, registro) só pelo servidor. Sem a chave do
// servidor (ambiente local), devolve o que conseguiu e avisa em `parcial`.
type ContextoAdmin = { supabase: any; userId: string }

async function dadosDoServidor(email?: string) {
  const avisos: string[] = []
  let compradores: CompradorBase[] = []
  let eventos: EventoBase[] = []
  let logins: LoginBase[] = []
  try {
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server')
    let c = supabaseAdmin.from('compradores').select('email, liberado, transacao, ultimo_evento, updated_at')
    if (email) c = c.eq('email', email.toLowerCase())
    const rc = await c
    if (rc.error) avisos.push('compras da Hotmart')
    else compradores = rc.data
    let e = supabaseAdmin.from('eventos_hotmart').select('email, evento, transacao, nome, telefone, criado_em').order('criado_em', { ascending: false }).limit(5000)
    if (email) e = e.eq('email', email.toLowerCase())
    const re = await e
    if (re.error) avisos.push('histórico da Hotmart (aplique a migração eventos_hotmart)')
    else eventos = re.data
    for (let page = 1; page <= 50; page++) {
      const { data, error } = await supabaseAdmin.auth.admin.listUsers({ page, perPage: 1000 })
      if (error) { avisos.push('dados do login'); break }
      logins.push(...data.users)
      if (data.users.length < 1000) break
    }
  } catch {
    avisos.push('compras, histórico e dados do login (chave do servidor indisponível neste ambiente)')
  }
  return { compradores, eventos, logins, parcial: avisos.length ? `Sem ${avisos.join(', ')}.` : null }
}

async function dadosDoAdmin(context: ContextoAdmin, userId?: string) {
  let p = context.supabase.from('profiles').select('id, nome, email, ativo, created_at')
  let s = context.supabase.from('simulacoes').select('id, user_id, nome, objetivo, estado, created_at, updated_at').order('updated_at', { ascending: false })
  if (userId) { p = p.eq('id', userId); s = s.eq('user_id', userId) }
  const [rp, rr, rs] = await Promise.all([p, context.supabase.from('user_roles').select('user_id, role'), s])
  if (rp.error || rr.error || rs.error) throw new Error('Não foi possível ler os usuários.')
  const admins = new Set<string>((rr.data as { user_id: string; role: string }[]).filter((x) => x.role === 'admin').map((x) => x.user_id))
  return { perfis: rp.data as PerfilBase[], admins, simulacoes: rs.data as (SimulacaoBase & { nome: string; objetivo: string; estado: string | null })[] }
}

export const listarUsuarios = createServerFn({ method: 'GET' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await ensureAdmin(context)
    const [admin, servidor] = await Promise.all([dadosDoAdmin(context), dadosDoServidor()])
    return { ...montarUsuarios({ ...admin, ...servidor }), parcial: servidor.parcial }
  })

export const fichaUsuario = createServerFn({ method: 'GET' })
  .middleware([requireSupabaseAuth])
  .validator((data) => z.object({ userId: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    await ensureAdmin(context)
    const admin = await dadosDoAdmin(context, data.userId)
    const perfil = admin.perfis[0]
    if (!perfil) throw new Error('Usuário não encontrado.')
    const servidor = await dadosDoServidor(perfil.email)
    const { usuarios } = montarUsuarios({ ...admin, ...servidor, logins: servidor.logins.filter((l) => l.id === perfil.id) })
    const usuario = usuarios[0]!
    const comprador = servidor.compradores[0] ?? null
    return {
      usuario,
      comprador: comprador ? { liberado: comprador.liberado, transacao: comprador.transacao, ultimoEvento: comprador.ultimo_evento, atualizadoEm: comprador.updated_at } : null,
      linha: linhaDoTempo({ usuario, eventos: servidor.eventos, comprador, simulacoes: admin.simulacoes }),
      simulacoes: admin.simulacoes.map((x) => ({ id: x.id, nome: x.nome, objetivo: x.objetivo, estado: x.estado, criadoEm: x.created_at, atualizadoEm: x.updated_at })),
      parcial: servidor.parcial,
    }
  })
