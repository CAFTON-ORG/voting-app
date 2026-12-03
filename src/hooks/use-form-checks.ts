"use client";

import { useState, type FormEvent } from "react";

import { firstProblem, type Check } from "@/lib/form-checks";

/**
 * Live checking for a form that submits to a server action. A field is first checked when the person leaves it, or when
 * they try to submit; from then on it is checked on every keystroke, so its message appears when the value is wrong and
 * goes away the moment it is right. `onSubmit` holds the submit back while anything is wrong.
 *
 * Spread `field(name)` on the shared field: it supplies `error`, `onBlur` and `onChange`, and turns the field's own
 * "hide on edit" off because this hook already clears the message.
 */
export function useFormChecks<Name extends string>(rules: Record<Name, Check[]>) {
  const [values, setValues] = useState<Partial<Record<Name, string>>>({});
  const [checked, setChecked] = useState<Partial<Record<Name, boolean>>>({});

  const problem = (name: Name, value = values[name] ?? "") => firstProblem(value, rules[name]);

  function field(name: Name) {
    return {
      error: checked[name] ? problem(name) : undefined,
      clearOnEdit: false,
      onBlur: (event: { currentTarget: { value: string } }) => {
        // Read the value now: the updater below runs later, when the event no longer has a target.
        const value = event.currentTarget.value;
        setValues((v) => ({ ...v, [name]: value }));
        setChecked((c) => ({ ...c, [name]: true }));
      },
      onChange: (event: { currentTarget: { value: string } }) => {
        const value = event.currentTarget.value;
        setValues((v) => ({ ...v, [name]: value }));
      },
    };
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    const data = new FormData(event.currentTarget);
    const names = Object.keys(rules) as Name[];
    const read = (name: Name) => String(data.get(name) ?? "");
    setValues(Object.fromEntries(names.map((name) => [name, read(name)])) as Record<Name, string>);
    setChecked(Object.fromEntries(names.map((name) => [name, true])) as Record<Name, boolean>);
    if (names.some((name) => problem(name, read(name)))) event.preventDefault();
  }

  return { field, onSubmit };
}
