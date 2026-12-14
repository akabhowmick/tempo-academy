import type { ReactNode } from "react";

// Small tracked label with a section number ("01  Our approach") above a section title.
export default function SectionLabel({ n, children }: { n: string; children: ReactNode }) {
  return (
    <p className="section-label">
      <span className="section-num">{n}</span>
      {children}
    </p>
  );
}
