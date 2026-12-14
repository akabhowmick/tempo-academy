import { Link, useParams } from "react-router-dom";
import Layout from "@/components/Layout";
import PageIntro from "@/components/PageIntro";
import BrandBand from "@/components/BrandBand";
import { useSeo } from "@/lib/useSeo";
import routeMeta from "@/lib/route-meta.json";
import { TEAM, initials } from "@/lib/team";
import NotFound from "@/pages/NotFound";

const META = routeMeta as Record<string, { title: string; description: string }>;

export default function TeamMember() {
  const { slug } = useParams();
  const person = TEAM.find((p) => p.slug === slug && p.bio);
  const path = `/about/${slug}`;
  // Hooks can't be conditional, so fall back to the 404 meta for unknown slugs.
  useSeo({ path: person ? path : "/404", ...(META[path] ?? META["/404"]) });

  if (!person?.bio) return <NotFound />;

  return (
    <Layout>
      <PageIntro eyebrow="Meet the team" title={person.name} crumbs={[{ label: "About us", to: "/about" }, { label: person.name }]}>
        {[person.credentials, person.role].filter(Boolean).join(" · ")}
      </PageIntro>

      <section className="section">
        <div className="wrap bio-grid">
          {person.img ? (
            <img className="bio-photo" src={`/assets/${person.img}`} width={600} height={600} alt={person.imgAlt ?? `Portrait of ${person.name}`} />
          ) : (
            <span className="bio-photo initials" aria-hidden="true">{initials(person)}</span>
          )}
          <div className="prose">
            {person.bio.map((para) => <p key={para}>{para}</p>)}
            <p className="bio-back"><Link className="btn btn-ghost" to="/about">Meet the rest of the team</Link></p>
          </div>
        </div>
      </section>

      <BrandBand title="Come meet us" text="Visits are by appointment. We would love to show you around." to="/contact" cta="Book a visit" />
    </Layout>
  );
}
