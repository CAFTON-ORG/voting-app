"use client";

import { useActionState, useEffect, useId, useState, useSyncExternalStore, type FormEvent } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, Globe, UserPlus, Vote } from "lucide-react";

import { Brand } from "@/components/shared/brand";
import { Field } from "@/components/shared/field";
import { Stepper } from "@/components/shared/stepper";
import { TextField } from "@/components/shared/text-field";
import { ThemePicker } from "@/components/shared/theme-picker";
import { Button } from "@/components/ui/button";
import type { ThemeId } from "@/config/themes";
import { SiteView } from "@/features/org-site/components/site-view";
import { DEFAULT_SITE } from "@/features/org-site/rules/site";
import { siteConfig } from "@/config/site";
import { publicSitePath } from "@/lib/public-url";
import { cn } from "@/lib/utils";

import { createOrganizationAction, type CreateOrganizationState } from "../actions/organizations";
import { slugify } from "../rules/slug";

const initial: CreateOrganizationState = {};

/** The site's own host, shown before the address being chosen. */
const siteHost = new URL(siteConfig.url).host;

const STEPS = [
  { id: "organization", label: "Your organization" },
  { id: "look", label: "Your look" },
];

const NEXT = [
  {
    href: "/events/new",
    icon: Vote,
    title: "Create your first vote",
    text: "Pick a starting point and add your choices.",
  },
  {
    href: "/website",
    icon: Globe,
    title: "Make your website yours",
    text: "A headline, a few words and your contact details.",
  },
  {
    href: "/team",
    icon: UserPlus,
    title: "Invite your team",
    text: "Election officers and auditors get only the access they need.",
  },
] as const;

/**
 * First-run setup as two short steps with the website taking shape beside them: the name and address, then the color.
 * The page on the right is the real website wearing the name and color as they are chosen. When it is made, a short
 * list says what to do next, so nobody lands on an empty dashboard wondering where to start.
 */
export function OnboardingWizard() {
  const [state, action, pending] = useActionState(createOrganizationAction, initial);
  const [step, setStep] = useState(0);
  const [name, setName] = useState("");
  const [custom, setCustom] = useState<string | null>(null);
  const [theme, setTheme] = useState<ThemeId>("ink");
  const slugId = useId();
  const slug = custom ?? slugify(name);
  const ready = name.trim().length >= 2;
  const url = publicSitePath(slug || "your-organization");
  // The new organization starts in the zone of the person setting it up. Settings can change it.
  const timeZone = useSyncExternalStore(
    () => () => undefined,
    () => Intl.DateTimeFormat().resolvedOptions().timeZone,
    () => "",
  );

  // A message about the name or address belongs on the first step.
  const [seenErrors, setSeenErrors] = useState<CreateOrganizationState["fieldErrors"]>(undefined);
  if (state.fieldErrors && state.fieldErrors !== seenErrors) {
    setSeenErrors(state.fieldErrors);
    setStep(0);
  }

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [step]);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    if (step < STEPS.length - 1) {
      event.preventDefault();
      if (step === 0 && !ready) return;
      setStep(step + 1);
    }
  }

  return (
    <div className="grid min-h-svh lg:grid-cols-2">
      <main id="main" className="flex flex-col px-6 py-8 sm:px-10 lg:px-14">
        <div className="flex items-center justify-between gap-4">
          <Link
            href="/"
            aria-label="Cafton home"
            className="focus-visible:ring-ring rounded-md focus-visible:ring-2 focus-visible:outline-none"
          >
            <Brand />
          </Link>
          {!state.saved && <p className="text-muted-foreground text-sm">Takes about a minute</p>}
        </div>

        <div className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-start py-10 lg:pt-20">
          {state.saved ? (
            <div className="grid gap-8">
              <div>
                <span className="bg-primary text-primary-foreground flex size-12 items-center justify-center rounded-full">
                  <Check className="size-6" aria-hidden="true" />
                </span>
                <h1 className="mt-6 text-3xl font-semibold tracking-tight text-balance">{name.trim()} is ready</h1>
                <p className="text-muted-foreground mt-2 text-pretty">
                  Your website is at <span className="text-foreground font-medium">{url}</span>. You start on the Free
                  plan, with nothing to pay. Compare plans any time in{" "}
                  <Link href="/plans" className="text-foreground underline underline-offset-4">
                    Plans
                  </Link>
                  . Here is what to do first.
                </p>
              </div>
              <ul className="grid gap-2">
                {NEXT.map(({ href, icon: Icon, title, text }) => (
                  <li key={href}>
                    <Link
                      href={href}
                      className="hover:bg-muted focus-visible:ring-ring flex items-center gap-4 rounded-xl border p-4 transition-colors focus-visible:ring-2 focus-visible:outline-none"
                    >
                      <span className="bg-muted flex size-10 shrink-0 items-center justify-center rounded-full">
                        <Icon className="size-5" aria-hidden="true" />
                      </span>
                      <span className="grid gap-0.5">
                        <span className="font-medium">{title}</span>
                        <span className="text-muted-foreground text-sm">{text}</span>
                      </span>
                      <ArrowRight className="text-muted-foreground ml-auto size-4" aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
              <Button size="lg" className="w-full" render={<Link href="/dashboard">Go to my dashboard</Link>} />
            </div>
          ) : (
            <form action={action} onSubmit={onSubmit} className="grid gap-8">
              <input type="hidden" name="name" value={name} />
              <input type="hidden" name="slug" value={slug} />
              <input type="hidden" name="theme" value={theme} />
              <input type="hidden" name="timeZone" value={timeZone} />

              <Stepper steps={STEPS} current={step} onSelect={setStep} />

              {step === 0 && (
                <div className="grid gap-6">
                  <div>
                    <h1 className="text-3xl font-semibold tracking-tight text-balance">Name your organization</h1>
                    <p className="text-muted-foreground mt-2 text-pretty">
                      This is what voters see at the top of your website and on every ballot.
                    </p>
                  </div>
                  <TextField
                    label="Organization name"
                    required
                    maxLength={80}
                    autoComplete="organization"
                    autoFocus
                    placeholder="e.g. Student Council"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    error={state.fieldErrors?.name}
                  />
                  <Field
                    id={slugId}
                    label="Your web address"
                    error={state.fieldErrors?.slug}
                    hint="Voters can visit this to find your votes. It is made from your name."
                  >
                    <div
                      className={cn(
                        "bg-background focus-within:ring-ring/50 flex min-w-0 items-center overflow-hidden rounded-lg border text-sm focus-within:ring-3",
                        state.fieldErrors?.slug && "border-destructive",
                      )}
                    >
                      <span className="text-muted-foreground bg-muted/60 shrink-0 self-stretch border-r px-3 py-2">
                        {siteHost}/
                      </span>
                      <input
                        id={slugId}
                        value={slug}
                        maxLength={40}
                        autoComplete="off"
                        spellCheck={false}
                        autoCapitalize="none"
                        placeholder="your-organization"
                        aria-invalid={state.fieldErrors?.slug ? true : undefined}
                        aria-describedby={state.fieldErrors?.slug ? `${slugId}-error` : `${slugId}-hint`}
                        onChange={(event) => setCustom(event.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))}
                        className="w-0 min-w-16 flex-1 bg-transparent px-2 py-2 font-medium outline-none sm:px-3"
                      />
                    </div>
                  </Field>
                </div>
              )}

              {step === 1 && (
                <div className="grid gap-6">
                  <div>
                    <h1 className="text-3xl font-semibold tracking-tight text-balance">Pick your color</h1>
                    <p className="text-muted-foreground mt-2 text-pretty">
                      It colors your public website. Each vote can have its own. Change it whenever you like.
                    </p>
                  </div>
                  <ThemePicker name="color" value={theme} onChange={(value) => setTheme(value as ThemeId)} />
                </div>
              )}

              <div className="flex items-center gap-3">
                {step > 0 && (
                  <Button type="button" variant="outline" size="lg" onClick={() => setStep(step - 1)}>
                    <ArrowLeft aria-hidden="true" /> Back
                  </Button>
                )}
                {step < STEPS.length - 1 ? (
                  <Button type="submit" size="lg" className="flex-1" disabled={step === 0 && !ready}>
                    Continue <ArrowRight aria-hidden="true" />
                  </Button>
                ) : (
                  <Button type="submit" size="lg" className="flex-1" disabled={pending}>
                    {pending ? "Creating…" : "Create my organization"}
                  </Button>
                )}
              </div>
            </form>
          )}
        </div>
      </main>

      <aside
        aria-label="Preview of your website"
        className="bg-muted/40 relative hidden items-center justify-center overflow-hidden p-10 lg:flex"
      >
        <div className="grid w-full max-w-md justify-items-center gap-4">
          <div aria-hidden="true" inert className="bg-background h-[40rem] w-full overflow-hidden rounded-2xl border">
            <SiteView
              data={{
                name: name.trim() || "Your organization",
                logoUrl: null,
                timeZone: timeZone || "UTC",
                readAt: 0,
                site: { ...DEFAULT_SITE, theme },
                events: [],
              }}
            />
          </div>
          <p className="text-sm font-medium">Your website, as voters will see it</p>
        </div>
      </aside>
    </div>
  );
}
