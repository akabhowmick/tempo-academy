import type { ReactNode } from "react";
import { Link } from "react-router-dom";

export interface Crumb {
  label: string;
  to?: string; // omit on the current page
}

// The intro band at the top of every inner page: ivory, a small breadcrumb, an italic
// eyebrow label in deep-sage, the H1, and a one-line intro. Home is always the first crumb.
export default function PageIntro({
  eyebrow,
  title,
  crumbs = [],
  children,
}: {
  eyebrow: string;
  title: string;
  crumbs?: Crumb[];
  children?: ReactNode;
}) {
  return (
    <div className="page-intro">
      <div className="wrap">
        <nav className="crumbs" aria-label="Breadcrumb">
          <ol>
            <li><Link to="/">Home</Link></li>
            {crumbs.map((c, i) => (
              <li key={c.label} aria-current={i === crumbs.length - 1 ? "page" : undefined}>
                {c.to ? <Link to={c.to}>{c.label}</Link> : c.label}
              </li>
            ))}
          </ol>
        </nav>
        <p className="eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        {children && <p className="intro-lede">{children}</p>}
      </div>
    </div>
  );
}
