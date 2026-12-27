import { Suspense, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { Sidebar } from "./Sidebar";
import { Topbar } from "./Topbar";
import { Skeleton } from "../ui/skeleton";

export function AppShell() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  return (
    <div className="min-h-screen">
      <Sidebar mobileOpen={mobileOpen} onClose={() => setMobileOpen(false)} />
      <div className="flex min-h-screen flex-col lg:pl-64">
        <Topbar onMenuClick={() => setMobileOpen(true)} />
        <main key={location.pathname} className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div className="mt-fade-up">
            <Suspense
              fallback={
                <div className="space-y-4" aria-busy="true" aria-label="Loading page">
                  <Skeleton className="h-9 w-64" />
                  <Skeleton className="h-4 w-96 max-w-full" />
                  <Skeleton className="h-72 w-full" />
                </div>
              }
            >
              <Outlet />
            </Suspense>
          </div>
        </main>
        <footer className="border-t border-border bg-background/55 px-6 py-4 text-center text-xs text-muted-foreground backdrop-blur-sm">
          © {new Date().getFullYear()} MediTrack · Healthcare, simplified
        </footer>
      </div>
    </div>
  );
}
