import { ReactNode } from "react";
import Header from "./Header";
import Footer from "./Footer";
import CallBar from "./CallBar";
import ClosureBanner from "./ClosureBanner";

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <>
      <Header />
      <main id="main">
        <ClosureBanner />
        {children}
      </main>
      <Footer />
      <CallBar />
    </>
  );
}
