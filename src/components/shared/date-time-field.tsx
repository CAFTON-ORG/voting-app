"use client";

import { useId, useState } from "react";
import { CalendarIcon, Check, ClockIcon, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

const pad = (n: number) => String(n).padStart(2, "0");
const STEP = 15;

/** Every time of day in 15-minute steps, as "HH:mm" and as people read it. */
const TIMES = Array.from({ length: (24 * 60) / STEP }, (_, i) => {
  const minutes = i * STEP;
  const hours = Math.floor(minutes / 60);
  return { value: `${pad(hours)}:${pad(minutes % 60)}`, minutes };
});

/** "14:30" → "2:30 PM". */
export function timeLabel(value: string) {
  const [hours, minutes] = value.split(":").map(Number);
  return `${hours % 12 === 0 ? 12 : hours % 12}:${pad(minutes)} ${hours < 12 ? "AM" : "PM"}`;
}

const split = (value: string) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value);
  return match
    ? { day: new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])), time: `${match[4]}:${match[5]}` }
    : { day: undefined, time: "" };
};
const dayString = (day: Date) => `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`;
const sameDay = (a: Date, b: Date) => dayString(a) === dayString(b);

/**
 * The standard date-and-time field, as in the earlier voting app: the shadcn Calendar picks the day, a searchable list
 * (Popover + Command) picks the time in 15-minute steps. Typing "2 pm" or "14" narrows the list. It holds a wall-clock
 * time "YYYY-MM-DDTHH:mm" in the organization's zone, and with `name` submits it like an input.
 *
 * With `notPast`, earlier days, and earlier times today, cannot be picked; the server checks again. A day picked
 * without a time starts at the next free quarter hour today, or 8:00 AM on another day.
 */
export function DateTimeField({
  label,
  name,
  value: controlled,
  defaultValue = "",
  onChange,
  required,
  clearable = false,
  notPast = false,
  hint,
  error,
  disabled,
}: {
  label: string;
  name?: string;
  /** Controlled value; leave out to let the field keep its own, starting from `defaultValue`. */
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  required?: boolean;
  clearable?: boolean;
  notPast?: boolean;
  hint?: string;
  error?: string;
  disabled?: boolean;
}) {
  const id = useId();
  const [own, setOwn] = useState(defaultValue);
  const value = controlled ?? own;
  const set = (next: string) => {
    if (controlled === undefined) setOwn(next);
    onChange?.(next);
  };
  const [dayOpen, setDayOpen] = useState(false);
  const [timeOpen, setTimeOpen] = useState(false);
  const { day, time } = split(value);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const pastMinutes = notPast && day && sameDay(day, now) ? now.getHours() * 60 + now.getMinutes() : -1;
  const firstFree = TIMES.find((t) => t.minutes > now.getHours() * 60 + now.getMinutes())?.value ?? "23:45";
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  const invalid = error ? "border-destructive ring-3 ring-destructive/20" : undefined;

  return (
    <div className="grid content-start gap-1.5">
      <Label htmlFor={id}>
        {label}
        {required && (
          <span aria-hidden="true" className="text-destructive">
            {" "}
            *
          </span>
        )}
      </Label>
      {name && <input type="hidden" name={name} value={value} />}
      <div className="flex flex-wrap items-center gap-2">
        <Popover open={dayOpen} onOpenChange={setDayOpen}>
          <PopoverTrigger
            render={
              <Button
                id={id}
                type="button"
                variant="outline"
                disabled={disabled}
                aria-describedby={describedBy}
                aria-invalid={error ? true : undefined}
                className={cn(
                  "min-w-0 flex-1 shrink basis-40 justify-start font-normal",
                  !day && "text-muted-foreground",
                  invalid,
                )}
              />
            }
          >
            <CalendarIcon aria-hidden="true" />
            <span className="truncate">
              {day ? new Intl.DateTimeFormat("en-PH", { dateStyle: "medium" }).format(day) : "Pick a date"}
            </span>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-auto p-0">
            <Calendar
              mode="single"
              selected={day}
              defaultMonth={day}
              disabled={notPast ? { before: today } : undefined}
              onSelect={(picked) => {
                if (!picked) return;
                const keep = time || (sameDay(picked, now) ? firstFree : "08:00");
                set(`${dayString(picked)}T${keep}`);
                setDayOpen(false);
              }}
            />
          </PopoverContent>
        </Popover>
        <Popover open={timeOpen} onOpenChange={setTimeOpen}>
          <PopoverTrigger
            render={
              <Button
                type="button"
                variant="outline"
                disabled={disabled || !day}
                aria-label={time ? `${label}: time, ${timeLabel(time)}` : `${label}: time`}
                className={cn("w-32 justify-start font-normal", !time && "text-muted-foreground", invalid)}
              />
            }
          >
            <ClockIcon aria-hidden="true" />
            <span className="truncate">{time ? timeLabel(time) : "Time"}</span>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-44 p-0">
            <Command>
              <CommandInput placeholder="Search, e.g. 2 pm" />
              <CommandList>
                <CommandEmpty>No such time.</CommandEmpty>
                <CommandGroup>
                  {TIMES.map((t) => (
                    <CommandItem
                      key={t.value}
                      value={`${timeLabel(t.value)} ${t.value}`}
                      disabled={t.minutes <= pastMinutes}
                      onSelect={() => {
                        if (day) set(`${dayString(day)}T${t.value}`);
                        setTimeOpen(false);
                      }}
                    >
                      {timeLabel(t.value)}
                      {t.value === time && <Check className="ml-auto" aria-hidden="true" />}
                    </CommandItem>
                  ))}
                </CommandGroup>
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>
        {clearable && value && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`Clear ${label.toLowerCase()}`}
            onClick={() => set("")}
          >
            <X aria-hidden="true" />
          </Button>
        )}
      </div>
      {hint && !error && (
        <p id={`${id}-hint`} className="text-muted-foreground text-xs">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} role="alert" className="text-destructive text-sm">
          {error}
        </p>
      )}
    </div>
  );
}
