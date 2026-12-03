"use client";

import { SelectField } from "@/components/shared/select-field";
import { TextAreaField, TextField } from "@/components/shared/text-field";
import { ThemePicker } from "@/components/shared/theme-picker";
import { Switch } from "@/components/ui/switch";
import { PAGE_LIMITS, type PageSettings } from "@/features/events/rules/page";

/** The settings of one event's voting page. The editor owns the values, so its preview changes as you type. */
export function PageSettingsFields({
  value,
  errors = {},
  onChange,
}: {
  value: PageSettings;
  errors?: Record<string, string | undefined>;
  onChange: (patch: Partial<PageSettings>) => void;
}) {
  return (
    <div className="grid gap-4">
      <ThemePicker value={value.theme} onChange={(theme) => onChange({ theme: theme as PageSettings["theme"] })} />
      <TextField
        label="Headline"
        value={value.headline}
        onChange={(event) => onChange({ headline: event.target.value })}
        maxLength={PAGE_LIMITS.headline}
        hint="Left empty, the event name is the headline."
        error={errors.headline}
      />
      <TextField
        label="Button wording"
        value={value.button}
        onChange={(event) => onChange({ button: event.target.value })}
        maxLength={PAGE_LIMITS.button}
        error={errors.button}
      />
      <TextField
        label="What voters choose between"
        value={value.optionWord}
        onChange={(event) => onChange({ optionWord: event.target.value })}
        maxLength={PAGE_LIMITS.optionWord}
        hint="Candidates, Nominees, Entries…"
        error={errors.optionWord}
      />
      <TextAreaField
        label="Notice"
        value={value.notice}
        onChange={(event) => onChange({ notice: event.target.value })}
        maxLength={PAGE_LIMITS.notice}
        hint="A short message at the top of the page."
        error={errors.notice}
      />
      <SelectField
        label="Show choices as"
        value={value.choiceLayout}
        onValueChange={(choiceLayout) => onChange({ choiceLayout: choiceLayout as PageSettings["choiceLayout"] })}
        options={[
          { value: "cards", label: "Photo cards" },
          { value: "list", label: "List" },
        ]}
        hint="Photo cards suit candidates and entries."
      />
      <label className="flex items-center justify-between gap-4 text-sm">
        <span>
          <span className="block font-medium">Introduce the choices</span>
          <span className="text-muted-foreground">Show them on the page before anyone signs in.</span>
        </span>
        <Switch checked={value.showChoices} onCheckedChange={(showChoices) => onChange({ showChoices })} />
      </label>
    </div>
  );
}
