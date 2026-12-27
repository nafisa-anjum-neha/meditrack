import type { ReactNode } from "react";
import { Activity, ShieldCheck, Sparkles } from "lucide-react";
import { Logo } from "../../components/layout/Logo";

interface AuthLayoutProps {
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
}

/** Split-screen shell for the public auth pages. */
export function AuthLayout({ title, subtitle, children, footer }: AuthLayoutProps) {
  return (
    <div className="flex min-h-screen">
      {/* Brand panel */}
      <aside className="relative hidden w-[44%] shrink-0 overflow-hidden bg-slate-950/75 backdrop-blur-[2px] lg:block dark:bg-slate-900/80">
        <div
          aria-hidden
          className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(13,148,136,0.35),transparent_55%),radial-gradient(ellipse_at_bottom_right,rgba(16,185,129,0.22),transparent_50%)]"
        />
        <div className="relative flex h-full flex-col justify-between p-10 text-white">
          <Logo to="/" textClassName="text-white" />
          <div className="space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-medium text-brand-200">
              <Sparkles className="size-3.5" /> Premium healthcare platform
            </div>
            <h2 className="max-w-md text-3xl font-semibold leading-tight tracking-tight">
              Every record, appointment and result — in one calm, secure place.
            </h2>
            <ul className="space-y-3 text-sm text-slate-300">
              <li className="flex items-start gap-2.5">
                <ShieldCheck className="mt-0.5 size-4 shrink-0 text-brand-400" />
                Granular, patient-controlled record sharing with doctors
              </li>
              <li className="flex items-start gap-2.5">
                <Activity className="mt-0.5 size-4 shrink-0 text-brand-400" />
                Real-time notifications for appointments, results and refills
              </li>
            </ul>
          </div>
          <p className="text-xs text-slate-400">
            © {new Date().getFullYear()} MediTrack · Built for patients, doctors and labs
          </p>
        </div>
      </aside>

      {/* Form panel */}
      <main className="flex flex-1 flex-col">
        <div className="flex items-center justify-between px-6 pt-6 lg:hidden">
          <Logo to="/" />
        </div>
        <div className="flex flex-1 items-center justify-center px-6 py-10">
          <div className="w-full max-w-md rounded-2xl border border-border bg-card/85 p-6 shadow-sm backdrop-blur-md sm:p-8">
            <div className="mb-7">
              <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
              {subtitle && <p className="mt-1.5 text-sm text-muted-foreground">{subtitle}</p>}
            </div>
            {children}
            {footer && <div className="mt-6 text-center text-sm text-muted-foreground">{footer}</div>}
          </div>
        </div>
      </main>
    </div>
  );
}
