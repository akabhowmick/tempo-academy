import { Link } from "react-router-dom";
import Layout from "@/components/Layout";
import PageIntro from "@/components/PageIntro";
import BrandBand from "@/components/BrandBand";
import { useSeo } from "@/lib/useSeo";
import routeMeta from "@/lib/route-meta.json";
import { GALLERY } from "@/lib/gallery";
import { photo, SIZES } from "@/lib/img";

export default function Gallery() {
  useSeo({ path: "/gallery", ...routeMeta["/gallery"] });

  return (
    <Layout>
      <PageIntro title="Gallery">
        Moments from our classes and community. Pick a category to see all its photos.
      </PageIntro>

      <section className="section">
        <div className="wrap">
          <div className="gallery-grid">
            {GALLERY.map((c, i) => (
              <Link className="gallery-link" to={`/gallery/${c.slug}`} key={c.slug}>
                <figure>
                  {/* The caption names the link, so the cover photo is decorative here. */}
                  {/* The first row is above the fold at every width, so it loads eagerly (it holds the page's LCP image); the rest are lazy. */}
                  <img {...photo(c.photos[0].img, 800, [400], SIZES.tiles)} width={800} height={800} loading={i < 3 ? "eager" : "lazy"} {...(i === 0 ? { fetchpriority: "high" } : {})} alt="" />
                  <figcaption>
                    <strong>{c.title}</strong> · {c.photos.length} photos
                  </figcaption>
                </figure>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <BrandBand title="Want to see it in person?" text="Book an appointment and visit the studio." to="/contact" cta="Get in touch" />
    </Layout>
  );
}
