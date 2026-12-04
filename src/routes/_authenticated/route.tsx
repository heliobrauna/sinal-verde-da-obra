import { createFileRoute, Outlet, redirect } from '@tanstack/react-router'
import { supabase } from '@/integrations/supabase/client'
import { Brand } from '@/components/app/Brand'
import { Button } from '@/components/ui/button'
import { SUPORTE_WHATSAPP } from '@/lib/suporte'

// Só entra quem está logado e tem acesso ativo (compra liberada na Hotmart) ou é admin.
export const Route = createFileRoute('/_authenticated')({
  ssr: false,
  beforeLoad: async () => {
    const { data, error } = await supabase.auth.getUser()
    if (error || !data.user) throw redirect({ to: '/login' })
    const [perfil, papeis] = await Promise.all([
      supabase.from('profiles').select('ativo').eq('id', data.user.id).maybeSingle(),
      supabase.from('user_roles').select('role').eq('user_id', data.user.id),
    ])
    if (perfil.error || papeis.error) throw new Error('Não foi possível conferir o seu acesso. Atualize a página.')
    const liberado = perfil.data?.ativo === true || papeis.data?.some((x) => x.role === 'admin') === true
    return { liberado, email: data.user.email ?? '' }
  },
  component: AreaProtegida,
})

function AreaProtegida() {
  const { liberado, email } = Route.useRouteContext()
  return liberado ? <Outlet /> : <AcessoNaoLiberado email={email} />
}

function AcessoNaoLiberado({ email }: { email: string }) {
  async function sair() {
    await supabase.auth.signOut()
    window.location.assign('/login')
  }
  return (
    <main className="flex min-h-screen items-center justify-center bg-card p-6">
      <div className="w-full max-w-md rounded-lg border bg-background p-7 shadow-2xl">
        <Brand />
        <h1 className="mt-10 text-2xl font-bold">Acesso não liberado</h1>
        <p className="mt-3 text-sm text-muted-foreground">
          Não há uma compra ativa para o e-mail <strong className="text-foreground">{email}</strong>.
        </p>
        <p className="mt-3 text-sm text-muted-foreground">
          Se você acabou de comprar, aguarde alguns minutos e confira de novo. Se comprou com outro e-mail, saia e crie a conta com o e-mail da compra. Após um reembolso, o acesso é encerrado.
        </p>
        <div className="mt-7 flex flex-col gap-3 sm:flex-row">
          <Button className="flex-1" onClick={() => window.location.reload()}>Conferir de novo</Button>
          <Button className="flex-1" variant="outline" onClick={() => void sair()}>Sair</Button>
        </div>
        <p className="mt-6 text-sm text-muted-foreground">
          Comprou com este e-mail e o acesso continua bloqueado?{' '}
          <a className="font-medium text-primary underline underline-offset-4" href={SUPORTE_WHATSAPP} target="_blank" rel="noopener noreferrer">Fale com o suporte pelo WhatsApp</a>.
        </p>
      </div>
    </main>
  )
}
