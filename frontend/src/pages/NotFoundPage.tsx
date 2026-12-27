import { Link } from "react-router-dom";
import { Compass } from "lucide-react";
import { Logo } from "../components/layout/Logo";
import { buttonVariants } from "../components/ui/button";
import { useAuth } from "../lib/auth";
import { cn } from "../lib/utils";

export function NotFoundPage() {
  const { user } = useAuth();

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-6 py-16 text-center">
      <Logo />
      <div className="mt-10 flex size-16 items-center justify-center rounded-2xl bg-brand-50 text-brand-600 dark:bg-brand-950/60 dark:text-brand-300">
        <Compass className="size-8" />
      </div>
      <p className="mt-6 text-sm font-semibold uppercase tracking-widest text-brand-600 dark:text-brand-400">
        404
      </p>
      <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
        This page doesn't exist
      </h1>
      <p className="mt-3 max-w-md text-sm text-muted-foreground">
        The link may be broken, or the page may have been moved. Let's get you back on track.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link className={cn(buttonVariants())} to={user ? "/app/dashboard" : "/"}>
          {user ? "Back to dashboard" : "Back to home"}
        </Link>
        {!user && (
          <Link className={cn(buttonVariants({ variant: "outline" }))} to="/login">
            Sign in
          </Link>
        )}
      </div>
    </div>
  );
}
