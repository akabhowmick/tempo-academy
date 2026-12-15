import { Link } from "react-router-dom";

// The one dark brand band on a page (forest, full width), just above the footer.
export default function BrandBand({ title, text, to, cta }: { title: string; text: string; to: string; cta: string }) {
  return (
    <section className="brand-band">
      <div className="wrap brand-band-inner">
        <div>
          <h2>{title}</h2>
          <p>{text}</p>
        </div>
        <Link className="btn" to={to}>{cta}</Link>
      </div>
    </section>
  );
}
