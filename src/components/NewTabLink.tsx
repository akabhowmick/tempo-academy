import type { ReactNode } from "react";

// A link that opens in a new tab. It always carries all three of:
//  - rel="noopener noreferrer"
//  - a decorative icon (aria-hidden) so sighted users can tell
//  - visually hidden text "(opens in a new tab)" so assistive tech and WCAG G201 are covered
// Use this component for any new-tab link instead of writing target="_blank" by hand (qa/tests/structure.spec.mjs enforces it).
export default function NewTabLink({ href, className, children }: { href: string; className?: string; children: ReactNode }) {
  return (
    <a className={className} href={href} target="_blank" rel="noopener noreferrer">
      {children}
      <svg className="ext-icon" aria-hidden="true" focusable="false" viewBox="0 0 16 16" width="1em" height="1em" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="square">
        <path d="M6.5 3.5H3.5v9h9v-3M9 3h4v4M13 3L7.5 8.5" />
      </svg>
      <span className="visually-hidden"> (opens in a new tab)</span>
    </a>
  );
}
