import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Calculator, CalendarPlus, ShoppingCart, UserCheck, Users } from "lucide-react";
import { AppShell } from "@/components/app/AppShell";
import { AvisoParcial } from "@/components/app/AdminUi";
import { Card, CardContent } from "@/components/ui/card";
import { listarUsuarios } from "@/lib/admin.functions";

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

// Números gerais. As simulações entram só pela contagem: o conteúdo é de cada usuário.
function Admin() {
  const listar = useServerFn(listarUsuarios);
  const [m, setM] = useState<{ usuarios: number; compra: number; novos: number; simulacoes: number; semConta: number } | null>(null);
  const [parcial, setParcial] = useState<string | null>(null);

  useEffect(() => {
    listar()
      .then((r) => {
        const mes = new Date();
        mes.setDate(1);
        mes.setHours(0, 0, 0, 0);
        setM({
          usuarios: r.usuarios.length,
          compra: r.usuarios.filter((u) => u.situacao === "compra").length,
          novos: r.usuarios.filter((u) => new Date(u.criadoEm) >= mes).length,
          simulacoes: r.usuarios.reduce((s, u) => s + u.simulacoes, 0),
          semConta: r.semConta.filter((c) => c.liberado).length,
        });
        setParcial(r.parcial);
      })
      .catch(() => setM({ usuarios: 0, compra: 0, novos: 0, simulacoes: 0, semConta: 0 }));
  }, []);

  const cards = [
    ["Usuários", m?.usuarios, Users],
    ["Com compra ativa", m?.compra, UserCheck],
    ["Novos no mês", m?.novos, CalendarPlus],
    ["Simulações", m?.simulacoes, Calculator],
    ["Compraram e não criaram conta", m?.semConta, ShoppingCart],
  ] as const;

  return (
    <AppShell>
      <p className="text-sm font-semibold text-secondary">MODO ADMINISTRADOR</p>
      <h1 className="mt-2 text-3xl font-bold">Visão geral</h1>
      <AvisoParcial texto={parcial} />
      <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {cards.map(([rotulo, valor, Icone]) => (
          <Card key={rotulo}>
            <CardContent className="p-5">
              <Icone className="size-5 text-secondary" />
              <p className="mt-6 text-sm text-muted-foreground">{rotulo}</p>
              <p className="mt-2 text-2xl font-bold">{valor ?? "…"}</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </AppShell>
  );
}
