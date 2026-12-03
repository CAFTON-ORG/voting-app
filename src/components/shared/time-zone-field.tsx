"use client";

import { useId, useState } from "react";
import { Check, ChevronsUpDown, Globe } from "lucide-react";

import { Field } from "@/components/shared/field";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

const words = (zone: string) => zone.replaceAll("_", " ");

/**
 * A time zone from several hundred names: a searchable list (Popover + Command, the shadcn combobox), since a plain
 * dropdown of this length cannot be read. Typing "manila" or "new york" finds it. Submits with `name` like an input.
 */
export function TimeZoneField({
  zones,
  defaultValue,
  name = "timeZone",
}: {
  zones: readonly string[];
  defaultValue: string;
  name?: string;
}) {
  const id = useId();
  const [value, setValue] = useState(defaultValue);
  const [open, setOpen] = useState(false);
  // A saved zone spelled another way stays offered rather than silently becoming the first in the list.
  const options = zones.includes(defaultValue) ? zones : [defaultValue, ...zones];
  return (
    <Field
      id={id}
      label="Time zone"
      hint="Voting times are typed and shown in this zone. Times already set keep the same moment."
    >
      <input type="hidden" name={name} value={value} />
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          render={
            <Button
              id={id}
              type="button"
              variant="outline"
              role="combobox"
              aria-expanded={open}
              aria-describedby={`${id}-hint`}
              className="w-full justify-start font-normal"
            />
          }
        >
          <Globe aria-hidden="true" />
          <span className="truncate">{words(value)}</span>
          <ChevronsUpDown className="text-muted-foreground ml-auto" aria-hidden="true" />
        </PopoverTrigger>
        <PopoverContent align="start" className="w-(--anchor-width) min-w-64 p-0">
          <Command>
            <CommandInput placeholder="Search, e.g. Manila" />
            <CommandList>
              <CommandEmpty>No such time zone.</CommandEmpty>
              <CommandGroup>
                {options.map((zone) => (
                  <CommandItem
                    key={zone}
                    value={words(zone)}
                    onSelect={() => {
                      setValue(zone);
                      setOpen(false);
                    }}
                  >
                    {words(zone)}
                    {zone === value && <Check className="ml-auto" aria-hidden="true" />}
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
    </Field>
  );
}
