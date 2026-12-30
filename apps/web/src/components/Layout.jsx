import { Suspense, useEffect } from "react";
import { Outlet, useLocation, useNavigationType } from "react-router-dom";
import { Navbar } from "./Navbar";
import { Footer } from "./Footer";

export function Layout() {
  const { pathname } = useLocation();
  const navigationType = useNavigationType();

  // A followed link opens at the top. Back and forward keep the browser's position.
  useEffect(() => {
    if (navigationType !== "POP") window.scrollTo(0, 0);
  }, [pathname, navigationType]);

  return (
    <div className="flex min-h-screen flex-col bg-[#f5f6fa] text-slate-900">
      <Navbar />
      <main className="flex-1">
        <Suspense
          fallback={
            <div className="min-h-screen py-16 text-center text-sm text-slate-600" role="status">
              Loading…
            </div>
          }
        >
          <Outlet />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}
