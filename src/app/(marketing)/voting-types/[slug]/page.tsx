import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { PageHero } from "@/components/marketing/page-hero";
import { Band, CheckList, FinalCta, Types } from "@/components/marketing/sections";
import { VOTING_TYPES, votingTypeOf } from "@/config/voting-types";
import { METHOD_INFO } from "@/features/events/rules/methods";
import { templateOf } from "@/features/events/rules/templates";

type Props = { params: Promise<{ slug: string }> };

export const generateStaticParams = () => VOTING_TYPES.map((type) => ({ slug: type.slug }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const type = votingTypeOf((await params).slug);
  return type
    ? { title: type.label, description: type.description, alternates: { canonical: `/voting-types/${type.slug}` } }
    : { title: "Not found" };
}

export default async function VotingTypePage({ params }: Props) {
  const type = votingTypeOf((await params).slug);
  if (!type) notFound();
  const template = templateOf(type.template);
  return (
    <>
      <PageHero
        eyebrow={type.label}
        title={type.title}
        description={type.description}
        trail={[{ label: "Voting types" }]}
      />
      <Band id="included" title="What you get">
        <CheckList lines={type.points} />
      </Band>
      <Band id="starter" title="The ballot you start with" description="Rename, remove or add anything." tone="paper-2">
        <ul className="grid gap-4 md:grid-cols-3">
          {template.contests.map((contest) => (
            <li key={contest.title} className="bg-mk-paper shadow-card grid content-start gap-1 rounded-xl p-5">
              <span className="text-lg font-semibold">{contest.title}</span>
              <span className="text-mk-ink-soft">{METHOD_INFO[contest.method].label}</span>
            </li>
          ))}
        </ul>
      </Band>
      <Types except={type.slug} limit={4} />
      <FinalCta />
    </>
  );
}
