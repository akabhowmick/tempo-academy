import { Link, useParams } from "react-router-dom";
import Layout from "@/components/Layout";
import PageIntro from "@/components/PageIntro";
import BrandBand from "@/components/BrandBand";
import { GALLERY } from "@/lib/gallery";
import NotFound from "@/pages/NotFound";
import { photo, SIZES } from "@/lib/img";

export default function GalleryCategory() {
  const { slug } = useParams();
  const category = GALLERY.find((c) => c.slug === slug);
  const path = `/gallery/${slug}`;
  if (!category) return <NotFound />;

  return (
    <Layout>
      <PageIntro title={category.title} back={{ label: "Gallery", to: "/gallery" }}>
        {category.photos.length} photos from our classes and community.
      </PageIntro>

      <section className="section">
        <div className="wrap">
          <div className="gallery-grid">
            {category.photos.map((p, i) => (
              <figure key={p.img}>
                <img {...photo(p.img, 800, [400], SIZES.tiles)} width={800} height={800} loading={i < 3 ? "eager" : "lazy"} {...(i === 0 ? { fetchpriority: "high" } : {})} alt={p.alt} />
              </figure>
            ))}
          </div>
          <p className="gallery-more">
            <Link className="btn btn-ghost" to="/gallery">Back to all photos</Link>
          </p>
        </div>
      </section>

      <BrandBand title="Want to see it in person?" text="Book an appointment and visit the studio." to="/contact" cta="Get in touch" />
    </Layout>
  );
}
