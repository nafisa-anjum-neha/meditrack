import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ArrowRight,
  BadgeCheck,
  Bell,
  CalendarDays,
  FlaskConical,
  Lock,
  ShieldCheck,
  Stethoscope,
  Users,
  Workflow,
} from "lucide-react";
import { Logo } from "../components/layout/Logo";
import { buttonVariants } from "../components/ui/button";
import { Badge } from "../components/ui/badge";

const FEATURES = [
  {
    icon: CalendarDays,
    title: "Smart scheduling",
    description: "Book doctors and lab slots in seconds with live availability and instant confirmations.",
  },
  {
    icon: ShieldCheck,
    title: "Patient-controlled access",
    description: "You decide which doctor sees which record — with scope, expiry and one-tap revocation.",
  },
  {
    icon: FlaskConical,
    title: "Lab results, delivered",
    description: "Diagnostics upload reports straight to your timeline the moment they're ready.",
  },
  {
    icon: Bell,
    title: "Real-time notifications",
    description: "Reminders, approvals and report-ready alerts stream in live — never miss a follow-up.",
  },
  {
    icon: Workflow,
    title: "One continuous record",
    description: "Prescriptions, imaging and discharge summaries versioned in a single timeline.",
  },
  {
    icon: Lock,
    title: "Secure by design",
    description: "Short-lived tokens, rotation with reuse detection, and encrypted object storage.",
  },
];

const STEPS = [
  { step: "01", title: "Create your account", description: "Patients, doctors and labs each get a tailored onboarding." },
  { step: "02", title: "Connect your care team", description: "Grant doctors scoped, expiring access to the records they need." },
  { step: "03", title: "Stay ahead of your health", description: "Appointments, results and refills flow into one calm timeline." },
];

const ROLES = [
  {
    icon: Users,
    title: "For patients",
    description: "All your records, appointments and lab results — portable and permissioned.",
    cta: "Join as a patient",
  },
  {
    icon: Stethoscope,
    title: "For doctors",
    description: "Run your schedule, request records and prescribe from one workspace.",
    cta: "Join as a doctor",
  },
  {
    icon: FlaskConical,
    title: "For diagnostic centers",
    description: "Manage your catalog, collection slots and report delivery end to end.",
    cta: "Join as a center",
  },
];

/** Shared scroll-reveal props (delay in seconds). */
function reveal(delay = 0) {
  return {
    initial: { opacity: 0, y: 16 },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true },
    transition: { duration: 0.5, delay },
  } as const;
}

export function LandingPage() {
  return (
    <div className="min-h-screen text-foreground">
      {/* Nav */}
      <header className="sticky top-0 z-40 border-b border-border bg-background/70 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <Logo />
          <nav className="hidden items-center gap-7 text-sm font-medium text-muted-foreground md:flex">
            <a href="#features" className="transition-colors hover:text-foreground">Features</a>
            <a href="#how" className="transition-colors hover:text-foreground">How it works</a>
            <a href="#roles" className="transition-colors hover:text-foreground">For everyone</a>
          </nav>
          <div className="flex items-center gap-2">
            <Link
              to="/login"
              className={buttonVariants({ variant: "ghost", className: "hidden sm:inline-flex" })}
            >
              Sign in
            </Link>
            <Link to="/register" className={buttonVariants({})}>
              Get started
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(13,148,136,0.14),transparent_55%)] dark:bg-[radial-gradient(ellipse_at_top,rgba(20,184,166,0.16),transparent_55%)]"
        />
        <div className="relative mx-auto max-w-6xl px-6 pb-20 pt-20 text-center sm:pt-28">
          <motion.div {...reveal()} className="flex justify-center">
            <Badge className="px-3 py-1">
              <BadgeCheck className="size-3.5" /> Trusted by clinics, doctors & labs
            </Badge>
          </motion.div>
          <motion.h1
            {...reveal(0.06)}
            className="mx-auto mt-6 max-w-3xl text-balance text-4xl font-semibold leading-[1.08] tracking-tight sm:text-6xl"
          >
            Healthcare, <span className="text-brand-600 dark:text-brand-400">simplified</span> — from
            appointment to diagnosis.
          </motion.h1>
          <motion.p
            {...reveal(0.12)}
            className="mx-auto mt-5 max-w-2xl text-pretty text-base text-muted-foreground sm:text-lg"
          >
            MediTrack connects patients, doctors and diagnostic centers in one secure platform —
            so every record is where it should be, and everyone sees exactly what they're allowed to.
          </motion.p>
          <motion.div {...reveal(0.18)} className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link to="/register" className={buttonVariants({ size: "lg" })}>
              Get started free <ArrowRight />
            </Link>
            <Link to="/login" className={buttonVariants({ variant: "outline", size: "lg" })}>
              Sign in
            </Link>
          </motion.div>

          <motion.div
            {...reveal(0.24)}
            className="mx-auto mt-14 grid max-w-3xl grid-cols-2 gap-4 sm:grid-cols-4"
          >
            {[
              { value: "4", label: "role-tailored workspaces" },
              { value: "100%", label: "patient-controlled sharing" },
              { value: "<15m", label: "token lifetime" },
              { value: "24/7", label: "live notifications" },
            ].map((stat) => (
              <div key={stat.label} className="rounded-2xl border border-border bg-card/82 p-4 backdrop-blur-sm">
                <p className="text-xl font-semibold tracking-tight text-brand-600 dark:text-brand-400">
                  {stat.value}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">{stat.label}</p>
              </div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="mx-auto max-w-6xl scroll-mt-20 px-6 py-20">
        <motion.div {...reveal()} className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">
            Everything care teams need, nothing they don't
          </h2>
          <p className="mt-3 text-muted-foreground">
            A focused set of primitives that replace scattered tools, spreadsheets and inbox threads.
          </p>
        </motion.div>
        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feature, i) => {
            const Icon = feature.icon;
            return (
              <motion.div
                key={feature.title}
                {...reveal((i % 3) * 0.06)}
                className="group rounded-2xl border border-border bg-card/82 p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)] backdrop-blur-sm transition-all hover:-translate-y-0.5 hover:shadow-lg hover:shadow-brand-500/5"
              >
                <div className="flex size-11 items-center justify-center rounded-xl bg-brand-50 text-brand-600 transition-colors group-hover:bg-brand-600 group-hover:text-white dark:bg-brand-950/60 dark:text-brand-300">
                  <Icon className="size-5" />
                </div>
                <h3 className="mt-4 text-sm font-semibold">{feature.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                  {feature.description}
                </p>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="border-y border-border bg-muted/40 py-20">
        <div className="mx-auto max-w-6xl scroll-mt-20 px-6">
          <motion.h2 {...reveal()} className="text-center text-3xl font-semibold tracking-tight sm:text-4xl">
            How it works
          </motion.h2>
          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {STEPS.map((item, i) => (
              <motion.div key={item.step} {...reveal(i * 0.08)} className="relative rounded-2xl border border-border bg-card/82 p-6 backdrop-blur-sm">
                <span className="text-xs font-semibold tracking-widest text-brand-600 dark:text-brand-400">
                  {item.step}
                </span>
                <h3 className="mt-3 text-base font-semibold">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{item.description}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Roles */}
      <section id="roles" className="mx-auto max-w-6xl scroll-mt-20 px-6 py-20">
        <motion.div {...reveal()} className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">One platform, three experiences</h2>
          <p className="mt-3 text-muted-foreground">
            Every role gets a workspace designed around its day-to-day.
          </p>
        </motion.div>
        <div className="mt-12 grid gap-5 lg:grid-cols-3">
          {ROLES.map((role, i) => {
            const Icon = role.icon;
            return (
              <motion.div key={role.title} {...reveal(i * 0.08)} className="flex flex-col rounded-2xl border border-border bg-card/82 p-7 backdrop-blur-sm">
                <div className="flex size-11 items-center justify-center rounded-xl bg-slate-900 text-white dark:bg-brand-500">
                  <Icon className="size-5" />
                </div>
                <h3 className="mt-4 text-base font-semibold">{role.title}</h3>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">{role.description}</p>
                <Link
                  to="/register"
                  className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-brand-600 hover:underline dark:text-brand-400"
                >
                  {role.cta} <ArrowRight className="size-4" />
                </Link>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-6xl px-6 pb-20">
        <motion.div {...reveal()} className="relative overflow-hidden rounded-3xl bg-slate-950 px-8 py-14 text-center dark:bg-brand-950">
          <div
            aria-hidden
            className="absolute inset-0 bg-[radial-gradient(ellipse_at_bottom_right,rgba(13,148,136,0.35),transparent_55%)]"
          />
          <div className="relative">
            <h2 className="mx-auto max-w-xl text-3xl font-semibold tracking-tight text-white">
              Ready to bring your health data together?
            </h2>
            <p className="mx-auto mt-3 max-w-md text-sm text-slate-300">
              Create an account in under a minute — no credit card, no setup calls.
            </p>
            <div className="mt-7 flex justify-center gap-3">
              <Link to="/register" className={buttonVariants({ size: "lg" })}>
                Create account <ArrowRight />
              </Link>
              <Link
                to="/login"
                className={buttonVariants({
                  variant: "outline",
                  size: "lg",
                  className: "border-white/20 bg-white/5 text-white hover:bg-white/10",
                })}
              >
                Sign in
              </Link>
            </div>
          </div>
        </motion.div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border bg-background/55 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-6 py-8 sm:flex-row">
          <Logo />
          <p className="text-xs text-muted-foreground">
            © {new Date().getFullYear()} MediTrack · Healthcare, simplified
          </p>
          <div className="flex gap-5 text-xs text-muted-foreground">
            <a href="#features" className="hover:text-foreground">Features</a>
            <Link to="/login" className="hover:text-foreground">Sign in</Link>
            <Link to="/register" className="hover:text-foreground">Register</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
