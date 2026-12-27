import { Link } from "react-router-dom";
import { Activity } from "lucide-react";
import { cn } from "../../lib/utils";

interface LogoProps {
  to?: string;
  className?: string;
  markClassName?: string;
  textClassName?: string;
}

export function Logo({ to = "/", className, markClassName, textClassName }: LogoProps) {
  return (
    <Link
      to={to}
      className={cn("flex items-center gap-2.5 font-semibold tracking-tight", className)}
      aria-label="MediTrack home"
    >
      <span
        className={cn(
          "flex size-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-sm shadow-brand-500/30",
          markClassName,
        )}
      >
        <Activity className="size-5" aria-hidden />
      </span>
      <span className={cn("text-lg", textClassName)}>
        Medi<span className="text-brand-600 dark:text-brand-400">Track</span>
      </span>
    </Link>
  );
}
