import { useId } from "react";

import { Input } from "./ui/input";

let zoneNames: ReadonlyArray<string> | undefined;

function timeZoneNames(): ReadonlyArray<string> {
  zoneNames ??= Intl.supportedValuesOf?.("timeZone") ?? [];
  return zoneNames;
}

/** The browser's IANA zone, such as Europe/Berlin. */
export function browserTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

/** Free text with the browser's zone names as suggestions; empty means the server's zone. */
export function ScheduleTimeZoneInput({
  id,
  value,
  placeholder,
  ariaLabel,
  onChange,
}: {
  id?: string;
  value: string;
  placeholder?: string | undefined;
  ariaLabel?: string;
  onChange: (value: string) => void;
}) {
  const listId = useId();
  return (
    <>
      <Input
        id={id}
        nativeInput
        className="w-56"
        list={listId}
        autoComplete="off"
        spellCheck={false}
        aria-label={ariaLabel}
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
      <datalist id={listId}>
        {timeZoneNames().map((zone) => (
          <option key={zone} value={zone} />
        ))}
      </datalist>
    </>
  );
}
