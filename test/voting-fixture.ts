import { randomUUID } from "node:crypto";

import { loadContests } from "@/features/events/repository/events";
import { createEvent, runCommand } from "@/features/events/services/events";
import type { ContestView, Method } from "@/features/events/types/core";
import type { Selection } from "@/features/public-voting/rules/ballot";

import { state } from "./mock-tenant";
import type { TestTenant } from "./test-database";

/** An event holding one contest of every method, three choices each (yes-or-no has its two). */
export async function buildEvent(tenant: TestTenant, name = `Vote ${randomUUID().slice(0, 6)}`) {
  const eventId = await createEvent(tenant, name, "blank");
  const methods: Method[] = ["single", "multiple", "yes_no", "ranked", "score"];
  await state.db.withTenant(tenant, async (tx) => {
    for (const [position, method] of methods.entries()) {
      const contest = await tx.contest.create({
        data: {
          organizationId: tenant.organizationId,
          eventId,
          title: method,
          method,
          maxChoices: method === "multiple" ? 2 : method === "ranked" || method === "score" ? 100 : 1,
          allowAbstain: method === "yes_no",
          position,
        },
      });
      const names = method === "yes_no" ? ["Yes", "No"] : ["A", "B", "C"];
      await tx.option.createMany({
        data: names.map((label, index) => ({
          organizationId: tenant.organizationId,
          eventId,
          contestId: contest.id,
          name: label,
          position: index,
        })),
      });
    }
  });
  const read = () => state.db.withTenant(tenant, (tx) => loadContests(tx, tenant.organizationId, eventId));
  const contests = await read();
  const event = await state.db.withTenant(tenant, (tx) => tx.event.findFirstOrThrow({ where: { id: eventId } }));
  return { eventId, slug: event.slug, contests, read };
}

export const open = (tenant: TestTenant, eventId: string) => runCommand(tenant, eventId, "open");

/** A complete, valid ballot that picks the choice at `pick` wherever there is a choice to make. */
export function ballotFor(contests: ContestView[], pick = 0): Selection[] {
  return contests.flatMap((contest): Selection[] => {
    // Like the real ballot, never offer a withdrawn choice.
    const c = { ...contest, options: contest.options.filter((o) => !o.withdrawn) };
    const option = c.options[Math.min(pick, c.options.length - 1)];
    if (c.method === "ranked")
      return [option, ...c.options.filter((o) => o !== option)].map((o, i) => ({
        contestId: c.id,
        optionId: o.id,
        rank: i + 1,
      }));
    if (c.method === "score")
      return c.options.map((o) => ({ contestId: c.id, optionId: o.id, score: o === option ? 5 : 2 }));
    return [{ contestId: c.id, optionId: option.id }];
  });
}
