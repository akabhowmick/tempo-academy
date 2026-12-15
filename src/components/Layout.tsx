import { ReactNode } from "react";
import Header from "./Header";
import Footer from "./Footer";
import CallBar from "./CallBar";
import ClosureBanner from "./ClosureBanner";

// `hero`: the page opens with a full-bleed photo hero (the home page). The header floats over it,
// and the page renders the schedule announcement itself, as the first thing inside the hero,
// so it still sits directly under the header and above the hero text.
export default function Layout({ children, hero = false }: { children: ReactNode; hero?: boolean }) {
  return (
    <>
      <Header overHero={hero} />
      <main id="main">
        {!hero && <ClosureBanner />}
        {children}
      </main>
      <Footer />
      <CallBar />
    </>
  );
}
