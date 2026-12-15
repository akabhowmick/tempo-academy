import { Outlet } from "react-router-dom";
import ScrollToTop from "@/components/ScrollToTop";
import RouteSeo from "@/components/RouteSeo";
import ErrorBoundary from "@/components/ErrorBoundary";

// Root layout: every route renders inside it (see src/routes.tsx). Each page wraps itself in <Layout> (header, footer).
export default function App() {
  return (
    <>
      <ScrollToTop />
      <RouteSeo />
      <ErrorBoundary>
        <Outlet />
      </ErrorBoundary>
    </>
  );
}
