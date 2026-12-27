import type { LucideIcon } from "lucide-react";
import { motion } from "framer-motion";
import { Card } from "../ui/card";
import { cn } from "../../lib/utils";

type Tone = "brand" | "success" | "warning" | "danger" | "info" | "slate";

const TONES: Record<Tone, string> = {
  brand: "bg-brand-50 text-brand-600 dark:bg-brand-950/60 dark:text-brand-300",
  success: "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-300",
  warning: "bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-300",
  danger: "bg-red-50 text-red-600 dark:bg-red-950/60 dark:text-red-300",
  info: "bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-300",
  slate: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
};

interface StatCardProps {
  label: string;
  value: string | number;
  icon: LucideIcon;
  tone?: Tone;
  hint?: string;
  index?: number;
}

export function StatCard({ label, value, icon: Icon, tone = "brand", hint, index = 0 }: StatCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay: index * 0.06, ease: [0.22, 1, 0.36, 1] }}
    >
      <Card className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-muted-foreground">{label}</p>
            <p className="mt-2 text-2xl font-semibold tracking-tight tabular-nums">{value}</p>
            {hint && <p className="mt-1 truncate text-xs text-muted-foreground">{hint}</p>}
          </div>
          <div className={cn("flex size-10 shrink-0 items-center justify-center rounded-xl", TONES[tone])}>
            <Icon className="size-5" aria-hidden />
          </div>
        </div>
      </Card>
    </motion.div>
  );
}
