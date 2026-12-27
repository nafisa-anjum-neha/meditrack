import { Link } from "react-router-dom";
import {
  ArrowRight,
  CalendarCheck,
  ClipboardList,
  Database,
  FileText,
  ShieldCheck,
  Users,
} from "lucide-react";
import { useAdminOverview, useBookingsSeries, useVerifications } from "../../hooks/useAdmin";
import { PageHeader } from "../../components/layout/PageHeader";
import { StatCard } from "../../components/layout/StatCard";
import { ChartCard } from "../../components/layout/ChartCard";
import { buttonVariants } from "../../components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../../components/ui/card";
import { EmptyState } from "../../components/ui/empty-state";
import { ErrorState } from "../../components/ui/error-state";
import { Skeleton, StatGridSkeleton } from "../../components/ui/skeleton";
import { StatusBadge } from "../../components/ui/status-badge";
import { formatDateTime, formatRelative } from "../../lib/format";
import { cn } from "../../lib/utils";
import { ROLE_LABEL } from "../../components/layout/nav";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const AXIS_TICK = { fill: "currentColor", fontSize: 12 };

const TOOLTIP_STYLE = {
  borderRadius: 12,
  border: "1px solid var(--color-border, #e2e8f0)",
  background: "var(--color-background, #fff)",
  fontSize: 12,
} as const;

export function AdminDashboardPage() {
  const overview = useAdminOverview();
  const series = useBookingsSeries(30);
  const verifications = useVerifications({ status: "PENDING" });

  const data = overview.data;
  const pendingQueue = (verifications.data ?? []).slice(0, 5);

  if (overview.isLoading) {
    return (
      <div className="space-y-6">
        <PageHeader title="Admin dashboard" description="Loading platform metrics…" />
        <StatGridSkeleton count={4} />
        <div className="grid gap-5 lg:grid-cols-3">
          <Skeleton className="h-72 lg:col-span-2" />
          <Skeleton className="h-72" />
        </div>
      </div>
    );
  }

  if (overview.error || !data) {
    return (
      <div className="space-y-6">
        <PageHeader title="Admin dashboard" />
        <ErrorState
          message="Could not load the platform overview."
          onRetry={() => void overview.refetch()}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Admin dashboard"
        description="Platform health, verification queue and recent activity."
        actions={
          <Link className={cn(buttonVariants({ variant: "outline" }))} to="/app/verifications">
            <ShieldCheck /> Verifications
          </Link>
        }
      />

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard index={0} label="Total users" value={data.totalUsers} icon={Users} tone="brand" />
        <StatCard
          index={1}
          label="Appointments this month"
          value={data.appointmentsThisMonth}
          icon={CalendarCheck}
          tone="info"
        />
        <StatCard
          index={2}
          label="Pending verifications"
          value={data.pendingVerifications}
          icon={ShieldCheck}
          tone={data.pendingVerifications > 0 ? "warning" : "slate"}
        />
        <StatCard
          index={3}
          label="Medical records"
          value={data.totalRecords}
          icon={Database}
          tone="success"
        />
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <ChartCard
          title="Bookings last 30 days"
          description="Appointments vs. diagnostic test bookings."
          className="lg:col-span-2"
        >
          {series.isLoading && <Skeleton className="h-64 w-full" />}
          {series.error && (
            <ErrorState
              message="Could not load the bookings series."
              onRetry={() => void series.refetch()}
            />
          )}
          {series.data && series.data.length === 0 && (
            <div className="flex h-64 items-center justify-center">
              <EmptyState
                icon={CalendarCheck}
                title="No activity yet"
                description="Daily booking counts appear here as the platform gets used."
              />
            </div>
          )}
          {series.data && series.data.length > 0 && (
            <div className="h-64 text-muted-foreground">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={series.data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="currentColor" opacity={0.25} />
                  <XAxis dataKey="date" tick={AXIS_TICK} stroke="currentColor" opacity={0.5} />
                  <YAxis tick={AXIS_TICK} stroke="currentColor" opacity={0.5} allowDecimals={false} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Legend />
                  <Line
                    type="monotone"
                    dataKey="appointments"
                    name="Appointments"
                    stroke="#6366f1"
                    strokeWidth={2.5}
                    dot={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="testBookings"
                    name="Test bookings"
                    stroke="#10b981"
                    strokeWidth={2.5}
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </ChartCard>

        <Card>
          <CardHeader>
            <CardTitle>Pending verifications</CardTitle>
            <CardDescription>Doctors and centers awaiting approval.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {verifications.isLoading && <Skeleton className="h-48 w-full" />}
            {verifications.error && (
              <ErrorState
                message="Could not load the queue."
                onRetry={() => void verifications.refetch()}
              />
            )}
            {!verifications.isLoading && !verifications.error && pendingQueue.length === 0 && (
              <EmptyState
                icon={ShieldCheck}
                title="Queue is clear"
                description="No pending verification requests."
              />
            )}
            {pendingQueue.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-border px-3.5 py-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{item.fullName}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {ROLE_LABEL[item.role] ?? item.role} · {formatRelative(item.createdAt)}
                  </p>
                </div>
                <StatusBadge value={item.verificationStatus} />
              </div>
            ))}
            <Link
              className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "w-full justify-center")}
              to="/app/verifications"
            >
              Review queue <ArrowRight />
            </Link>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Recent activity</CardTitle>
            <CardDescription>Latest audited actions across the platform.</CardDescription>
          </CardHeader>
          <CardContent>
            {data.recentActivity.length === 0 ? (
              <EmptyState
                icon={FileText}
                title="No activity recorded"
                description="Audited actions will appear here."
              />
            ) : (
              <ul className="space-y-3">
                {data.recentActivity.slice(0, 8).map((activity, index) => (
                  <li key={`${activity.at}-${index}`} className="flex items-start gap-3">
                    <span className="mt-1.5 size-2 shrink-0 rounded-full bg-brand-500" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm">
                        <span className="font-medium">{activity.action}</span>{" "}
                        <span className="text-muted-foreground">by {activity.actor}</span>
                      </p>
                      <p className="truncate text-xs text-muted-foreground">{activity.detail}</p>
                    </div>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {formatDateTime(activity.at)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Platform totals</CardTitle>
            <CardDescription>Everything registered so far.</CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-4">
            {[
              { label: "Patients", value: data.totalPatients ?? 0, icon: Users },
              { label: "Doctors", value: data.totalDoctors ?? 0, icon: ShieldCheck },
              { label: "Centers", value: data.totalCenters ?? 0, icon: ClipboardList },
              { label: "Prescriptions", value: data.totalPrescriptions, icon: FileText },
              { label: "Test bookings", value: data.totalTestBookings, icon: CalendarCheck },
              { label: "Appointments", value: data.totalAppointments, icon: CalendarCheck },
            ].map((entry) => (
              <div key={entry.label} className="rounded-xl border border-border px-3.5 py-3">
                <div className="flex items-center gap-2 text-muted-foreground">
                  <entry.icon className="size-4" />
                  <span className="text-xs">{entry.label}</span>
                </div>
                <p className="mt-1 text-xl font-semibold">{entry.value}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
