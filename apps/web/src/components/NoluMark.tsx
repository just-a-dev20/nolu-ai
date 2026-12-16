import type { SVGProps } from "react";

/** The monochrome Nolu mark from `assets/brand/nolu-mark.svg`. */
export function NoluMark(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...props} viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path
        d="M11.5 48.5V28.5a10 10 0 0 1 20 0v10a10 10 0 0 0 20 0V36.5"
        stroke="currentColor"
        strokeWidth="13"
        strokeLinecap="round"
      />
      <circle cx="51.5" cy="16.5" r="8" fill="currentColor" />
    </svg>
  );
}
