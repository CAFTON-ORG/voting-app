"use client";

import { useActionState, useState } from "react";
import { Plus, Trash2 } from "lucide-react";

import { BannerField } from "@/components/shared/banner-field";
import { CopyLink } from "@/components/shared/copy-link";
import { DevicePreview } from "@/components/shared/device-preview";
import { FormFeedback } from "@/components/shared/form-feedback";
import { TextAreaField, TextField } from "@/components/shared/text-field";
import { ThemePicker } from "@/components/shared/theme-picker";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PublicFooter, PublicHeader, type PublicOrganization } from "@/features/public-voting/components/public-shell";
import { LogoForm } from "@/features/tenancy/components/logo-form";
import { themeStyle } from "@/config/themes";
import { cn } from "@/lib/utils";

import { removeSiteBannerAction, updateSiteAction, uploadSiteBannerAction, type SiteState } from "../actions/site";
import {
  BUTTON_RADIUS,
  BUTTON_SHAPES,
  contactOf,
  SITE_LIMITS,
  SITE_SECTIONS,
  type ButtonShape,
  type SiteSection,
  type SiteSettings,
} from "../rules/site";
import { SiteView, type SiteData } from "./site-view";

const initial: SiteState = {};

const SHAPE_LABEL: Record<ButtonShape, string> = { rounded: "Rounded", pill: "Pill", square: "Square" };

const plural = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;

/** One line under each tab saying what is in it, as the booking editor does. */
function tabStatus(site: SiteSettings) {
  const ways = [site.email, site.phone, site.website, site.facebook, site.instagram].filter(Boolean).length;
  // "Past votes" is its own switch, beside the four sections.
  const on = Object.values(site.sections).filter(Boolean).length + (site.showPast ? 1 : 0);
  return {
    look: `${site.banner ? "Your banner photo" : "No banner photo, your color is used"} · ${SHAPE_LABEL[site.buttonShape]} buttons`,
    words: site.headline || site.about ? "Your headline and About text" : "Using your name as the headline",
    contact: ways ? plural(ways, "way to reach you", "ways to reach you") : "No contact details yet",
    sections: `${on} of 5 sections on · ${plural(site.faq.length, "question")}`,
  };
}

/**
 * The website editor, laid out as booking's: where the site lives and a tabbed form on the left, the real page on the
 * right with its own header and footer, updating as you type. Every field stays in the form whichever tab is open, so
 * one Save keeps them all.
 */
export function SiteEditor({
  data,
  url,
  organization,
  canEditLogo,
}: {
  data: SiteData;
  url: string;
  organization: Omit<PublicOrganization, "contact">;
  /** Owners may change the logo here too; it lives in Settings as well. */
  canEditLogo: boolean;
}) {
  const [state, action, pending] = useActionState(updateSiteAction, initial);
  const [draft, setDraft] = useState(data.site);
  const set = <K extends keyof SiteSettings>(key: K, value: SiteSettings[K]) =>
    setDraft((current) => ({ ...current, [key]: value }));
  const setSection = (key: SiteSection, on: boolean) => set("sections", { ...draft.sections, [key]: on });
  const setFaq = (index: number, part: "q" | "a", value: string) =>
    set(
      "faq",
      draft.faq.map((item, i) => (i === index ? { ...item, [part]: value } : item)),
    );
  const status = tabStatus({ ...draft, banner: data.site.banner });
  const errors = state.fieldErrors ?? {};

  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
      <div className="grid gap-4">
        <Card>
          <CardHeader>
            <CardTitle>Share your website</CardTitle>
            <CardDescription>Every vote that is not a draft is listed on it.</CardDescription>
          </CardHeader>
          <CardContent>
            <CopyLink url={url} label="Open website" />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Customize</CardTitle>
            <CardDescription>Your name is changed in Settings.</CardDescription>
          </CardHeader>
          <CardContent>
            <form action={action} className="grid gap-5">
              <FormFeedback state={state} />
              <Tabs defaultValue="look" className="gap-4">
                <TabsList className="grid w-full grid-cols-4">
                  <TabsTrigger value="look">Look</TabsTrigger>
                  <TabsTrigger value="words">Words</TabsTrigger>
                  <TabsTrigger value="contact">Contact</TabsTrigger>
                  <TabsTrigger value="sections">Sections</TabsTrigger>
                </TabsList>

                <TabsContent value="look" keepMounted className="grid gap-5 data-[hidden]:hidden">
                  <p className="text-muted-foreground text-sm">{status.look}</p>
                  <div className="grid gap-2">
                    <p className="text-sm font-medium">Logo</p>
                    {canEditLogo ? (
                      <LogoForm organizationName={organization.name} logoUrl={organization.logoUrl} />
                    ) : (
                      <p className="text-muted-foreground text-sm">Only an owner can change the logo.</p>
                    )}
                  </div>
                  <BannerField
                    label="Banner photo"
                    path={data.site.banner}
                    hint="Optional. A wide picture across the top, with your name over it. Without one, the banner is your color, softly lit."
                    upload={uploadSiteBannerAction}
                    remove={removeSiteBannerAction}
                  />
                  <ThemePicker value={draft.theme} onChange={(value) => set("theme", value as SiteSettings["theme"])} />
                  <fieldset className="grid gap-2">
                    <legend className="mb-2 text-sm font-medium">Button shape</legend>
                    <div className="grid grid-cols-3 gap-2">
                      {BUTTON_SHAPES.map((shape) => (
                        <label
                          key={shape}
                          className={cn(
                            "has-focus-visible:ring-ring grid cursor-pointer justify-items-center gap-2 rounded-lg border p-3 text-sm has-focus-visible:ring-2",
                            draft.buttonShape === shape && "border-foreground",
                          )}
                        >
                          <input
                            type="radio"
                            name="buttonShape"
                            value={shape}
                            checked={draft.buttonShape === shape}
                            onChange={() => set("buttonShape", shape)}
                            className="sr-only"
                          />
                          <span aria-hidden="true" className={cn("bg-foreground h-6 w-14", BUTTON_RADIUS[shape])} />
                          {SHAPE_LABEL[shape]}
                        </label>
                      ))}
                    </div>
                  </fieldset>
                </TabsContent>

                <TabsContent value="words" keepMounted className="grid gap-4 data-[hidden]:hidden">
                  <p className="text-muted-foreground text-sm">{status.words}</p>
                  <TextField
                    label="Headline"
                    name="headline"
                    value={draft.headline}
                    onChange={(e) => set("headline", e.target.value)}
                    maxLength={SITE_LIMITS.headline}
                    hint="Left empty, your organization's name is the headline."
                  />
                  <TextAreaField
                    label="About"
                    name="about"
                    rows={6}
                    value={draft.about}
                    onChange={(e) => set("about", e.target.value)}
                    maxLength={SITE_LIMITS.about}
                    hint="The first paragraph also shows under the headline."
                  />
                  <TextField
                    label="Notice bar"
                    name="notice"
                    value={draft.notice}
                    onChange={(e) => set("notice", e.target.value)}
                    maxLength={SITE_LIMITS.notice}
                    hint="Optional. One line across the very top, such as a deadline."
                  />
                </TabsContent>

                <TabsContent value="contact" keepMounted className="grid gap-4 data-[hidden]:hidden">
                  <p className="text-muted-foreground text-sm">{status.contact}</p>
                  <TextField
                    label="Email"
                    name="email"
                    type="email"
                    value={draft.email}
                    onChange={(e) => set("email", e.target.value)}
                    maxLength={SITE_LIMITS.email}
                    error={errors.email}
                  />
                  <TextField
                    label="Phone"
                    name="phone"
                    type="tel"
                    value={draft.phone}
                    onChange={(e) => set("phone", e.target.value)}
                    maxLength={SITE_LIMITS.phone}
                    error={errors.phone}
                  />
                  <TextField
                    label="Your other website"
                    name="website"
                    value={draft.website}
                    onChange={(e) => set("website", e.target.value)}
                    maxLength={SITE_LIMITS.link}
                    placeholder="example.com"
                    error={errors.website}
                  />
                  <TextField
                    label="Facebook page"
                    name="facebook"
                    value={draft.facebook}
                    onChange={(e) => set("facebook", e.target.value)}
                    maxLength={SITE_LIMITS.link}
                    placeholder="facebook.com/yourpage"
                    error={errors.facebook}
                  />
                  <TextField
                    label="Instagram"
                    name="instagram"
                    value={draft.instagram}
                    onChange={(e) => set("instagram", e.target.value)}
                    maxLength={SITE_LIMITS.link}
                    placeholder="instagram.com/yourname"
                    error={errors.instagram}
                  />
                </TabsContent>

                <TabsContent value="sections" keepMounted className="grid gap-5 data-[hidden]:hidden">
                  <p className="text-muted-foreground text-sm">{status.sections}</p>
                  <div className="divide-y rounded-lg border">
                    {(Object.keys(SITE_SECTIONS) as SiteSection[]).map((key) => (
                      <label key={key} className="flex items-center justify-between gap-4 px-4 py-3">
                        <span className="grid gap-0.5">
                          <span className="text-sm font-medium">{SITE_SECTIONS[key].label}</span>
                          <span className="text-muted-foreground text-xs">{SITE_SECTIONS[key].hint}</span>
                        </span>
                        <input type="hidden" name={`section.${key}`} value={draft.sections[key] ? "on" : "off"} />
                        <Switch checked={draft.sections[key]} onCheckedChange={(on) => setSection(key, on)} />
                      </label>
                    ))}
                    <label className="flex items-center justify-between gap-4 px-4 py-3">
                      <span className="grid gap-0.5">
                        <span className="text-sm font-medium">Past votes</span>
                        <span className="text-muted-foreground text-xs">
                          Closed and final votes, under the current ones.
                        </span>
                      </span>
                      <Switch name="showPast" checked={draft.showPast} onCheckedChange={(v) => set("showPast", v)} />
                    </label>
                  </div>

                  <fieldset className="grid gap-3">
                    <legend className="mb-1 text-sm font-medium">Questions and answers</legend>
                    <input type="hidden" name="faq" value={JSON.stringify(draft.faq)} />
                    {draft.faq.map((item, index) => (
                      <div key={index} className="grid gap-3 rounded-lg border p-3">
                        <div className="flex items-center justify-between">
                          <span className="text-muted-foreground text-xs font-medium">Question {index + 1}</span>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Remove question ${index + 1}`}
                            onClick={() =>
                              set(
                                "faq",
                                draft.faq.filter((_, i) => i !== index),
                              )
                            }
                          >
                            <Trash2 aria-hidden="true" />
                          </Button>
                        </div>
                        <TextField
                          label="Question"
                          value={item.q}
                          onChange={(e) => setFaq(index, "q", e.target.value)}
                          maxLength={SITE_LIMITS.question}
                        />
                        <TextAreaField
                          label="Answer"
                          rows={3}
                          value={item.a}
                          onChange={(e) => setFaq(index, "a", e.target.value)}
                          maxLength={SITE_LIMITS.answer}
                        />
                      </div>
                    ))}
                    {errors.faq && <p className="text-destructive text-sm">{errors.faq}</p>}
                    {draft.faq.length < SITE_LIMITS.faq && (
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => set("faq", [...draft.faq, { q: "", a: "" }])}
                      >
                        <Plus aria-hidden="true" /> Add a question
                      </Button>
                    )}
                  </fieldset>
                </TabsContent>
              </Tabs>
              <Button type="submit" size="lg" disabled={pending}>
                {pending ? "Saving…" : "Save website"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      <DevicePreview address={url}>
        {/* The whole page as visitors get it, header and footer included. Not usable here, only to look at. */}
        <div inert style={themeStyle(draft.theme)}>
          <PublicHeader organization={organization} controls={false} />
          <SiteView data={{ ...data, site: { ...draft, banner: data.site.banner } }} preview />
          <PublicFooter organization={{ ...organization, contact: contactOf(draft) }} theme={draft.theme} siteHome />
        </div>
      </DevicePreview>
    </div>
  );
}
