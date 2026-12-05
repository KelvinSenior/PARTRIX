"use client";

import { useEffect, useRef, useState, type FocusEvent, type InputHTMLAttributes } from "react";

type NativeProps = Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "type" | "min" | "max">;

/** Selects the whole value when a number field gains focus, so typing replaces a pre-filled "0". */
export function selectAllOnFocus(event: FocusEvent<HTMLInputElement>) {
  const input = event.currentTarget;
  // Some browsers move the caret after focus; select on the next frame as well.
  input.select();
  requestAnimationFrame(() => {
    if (document.activeElement === input) input.select();
  });
}

function clamp(value: number, min?: number, max?: number) {
  let next = value;
  if (typeof min === "number") next = Math.max(min, next);
  if (typeof max === "number") next = Math.min(max, next);
  return next;
}

/**
 * A number field that can be cleared while typing.
 *
 * Plain controlled `<input type="number">` bound to a number turns an empty box
 * into 0 on every keystroke, so clearing it and typing "200" gives "0200". This
 * keeps the typed text as a draft, reports `emptyValue` while the box is empty,
 * and applies `min`/`max`/`integer` only when the field loses focus.
 */
export default function NumberInput({
  value,
  onValueChange,
  min,
  max,
  integer = false,
  emptyValue,
  blankWhenEmpty = false,
  onBlur,
  onFocus,
  ...rest
}: NativeProps & {
  value: number;
  onValueChange: (value: number) => void;
  min?: number;
  max?: number;
  /** Round to a whole number on blur. */
  integer?: boolean;
  /** Value reported while the box is empty. Defaults to `min`, or 0. */
  emptyValue?: number;
  /** Show an empty box (and the placeholder) instead of the empty value, e.g. an amount not entered yet. */
  blankWhenEmpty?: boolean;
}) {
  const fallback = emptyValue ?? min ?? 0;
  const display = (next: number) => (!Number.isFinite(next) || (blankWhenEmpty && next === fallback) ? "" : String(next));
  const [draft, setDraft] = useState(() => display(value));
  const lastReported = useRef(value);

  // Follow changes made outside the field (e.g. "+1" buttons, discard, reload).
  useEffect(() => {
    if (value !== lastReported.current) {
      lastReported.current = value;
      setDraft(display(value));
    }
    // display only depends on props that do not change while the field is mounted.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  function report(next: number) {
    lastReported.current = next;
    onValueChange(next);
  }

  return (
    <input
      {...rest}
      type="number"
      inputMode={rest.inputMode ?? (integer ? "numeric" : "decimal")}
      min={min}
      max={max}
      step={rest.step ?? (integer ? 1 : "any")}
      value={draft}
      onFocus={(event) => {
        selectAllOnFocus(event);
        onFocus?.(event);
      }}
      onChange={(event) => {
        const raw = event.target.value;
        setDraft(raw);
        if (raw.trim() === "") {
          report(fallback);
          return;
        }
        const parsed = Number(raw);
        if (Number.isFinite(parsed)) report(parsed);
      }}
      onBlur={(event) => {
        const parsed = draft.trim() === "" ? fallback : Number(draft);
        let next = Number.isFinite(parsed) ? parsed : fallback;
        if (integer) next = Math.floor(next);
        next = clamp(next, min, max);
        setDraft(display(next));
        if (next !== lastReported.current) report(next);
        onBlur?.(event);
      }}
    />
  );
}
