import { createFileRoute } from "@tanstack/react-router";
import { Compass, Eye, HeartHandshake, Sprout } from "lucide-react";
import { SiteLayout } from "@/components/SiteLayout";
import celulaFoto from "@/assets/celula-1.jpg";

export const Route = createFileRoute("/sobre")({
  head: () => ({
    meta: [
      { title: "Quem somos — Célula Zuriel" },
      {
        name: "description",
        content:
          "Nossa história, como funcionam as células na Igreja Videira, missão, visão e valores.",
      },
      { property: "og:title", content: "Quem somos — Célula Zuriel" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      {
        property: "og:description",
        content: "História, funcionamento das células, missão, visão e valores.",
      },
    ],
  }),
  component: Sobre,
});

const VALORES = [
  {
    icon: HeartHandshake,
    title: "Missão",
    text: "Levar o amor de Cristo para dentro das casas, formando discípulos que cuidam de discípulos.",
  },
  {
    icon: Eye,
    title: "Visão",
    text: `Nosso encargo é edificar uma igreja de vencedores,
onde cada membro é um sacerdote e cada casa uma extensão da igreja,
conquistando, assim, a nossa geração para Cristo, através de células que se multiplicam.`,
  },
  {
    icon: Sprout,
    title: "Valores",
    text: `Cada crente é um ministro: Todos têm acesso direto a Deus e podem ser usados para abençoar e ministrar a outros.
Deus não habita em prédios: A verdadeira habitação de Deus é o espírito do crente, e não uma construção física.
Unidade e propósito: Caminhar em unidade de linguagem, propósito e obra para tornar a visão possível.
Células e unção: As reuniões nos lares são o odre, enquanto o mover do Espírito Santo é o vinho novo.
Autoridade e ordem: Respeitar a ordenação estabelecida por Deus na família e na liderança espiritual.`,
  },
  {
    icon: Compass,
    title: "Como funciona",
    text: `Encontro semanal na casa dos líderes, com muito louvor, um tema bíblico do último culto para compartilharmos, oração pelos pedidos, uma deliciosa comunhão e boas risadas.
    O funcionamento prático da Igreja Videira é estruturado em dois pilares fundamentais: as Células, que promovem a vivência comunitária em pequenos grupos semanais, e a Trilho do Vencedor, um processo sequencial voltado para o crescimento espiritual e a formação de liderança.`,
  },
];

function Sobre() {
  return (
    <SiteLayout>
      <section className="mx-auto w-full max-w-6xl px-5 py-14">
        <p className="eyebrow">Quem somos</p>
        <h1 className="mt-2 max-w-3xl text-4xl">
          Uma célula da Igreja Videira que nasceu de uma sala de estar
        </h1>
        <p className="mt-5 max-w-2xl text-muted-foreground">
          Começamos em 2020 com quatro pessoas, e um caderno de pedidos de oração. Desde
          então, nossa célula virou uma família: gente que se ajuda nas mudanças, que ora nas
          madrugadas difíceis e que comemora cada vitória junto.
        </p>

        <div className="surface-card mt-10 overflow-hidden">
          <img
            src={celulaFoto}
            alt="Célula reunida na sala de casa"
            width={1200}
            height={800}
            loading="lazy"
            className="h-72 w-full object-cover sm:h-96"
          />
        </div>
      </section>

      <section className="border-y border-border/70 bg-secondary/40">
        <div className="mx-auto w-full max-w-6xl px-5 py-14">
          <p className="eyebrow">Células na Videira</p>
          <h2 className="mt-2 text-3xl">Pequenos grupos, cuidado grande</h2>
          <div className="mt-6 grid gap-6 text-muted-foreground md:grid-cols-2">
            <p>
              Na Igreja Videira, a célula é a base da vida em comunidade. Cada grupo tem líderes,
              e/ou anfitriãos que abrem a casa e um timóteo em formação para liderar a próxima célula.
              Quando o grupo cresce, ele se multiplica — e a rede continua se expandindo.
            </p>
            <p>
              Os encontros duram cerca de duas horas: louvor, uma palavra prática ligada ao que
              a igreja está pregando no culto, oração pelos pedidos da semana e um tempo de
              confraternização. Não é preciso ser membro da igreja nem saber nada da Bíblia para
              participar.
            </p>
          </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-5 py-14">
        <div className="grid gap-4 sm:grid-cols-2">
          {VALORES.map((item) => (
            <div key={item.title} className="surface-card p-6">
              <item.icon className="size-6 text-primary" />
              <h3 className="mt-4 text-xl">{item.title}</h3>
              <p className="mt-2 text-sm text-muted-foreground whitespace-pre-line">{item.text}</p>
            </div>
          ))}
        </div>
      </section>
    </SiteLayout>
  );
}
