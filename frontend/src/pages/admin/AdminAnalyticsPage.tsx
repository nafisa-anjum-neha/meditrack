import { useMemo } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  CalendarCheck,
  Database,
  FileText,
  Pill,
  Stethoscope,
  TestTube,
  Users,
} from "lucide-react";
import { useAdminOverview, useBookingsSeries } from "../../hooks/useAdmin";
import { PageHeader } from "../../components/layout/PageHeader";
import { StatCard } from "../../components/layout/StatCard";
import { ChartCard } from "../../components/layout/ChartCard";
import { EmptyState } from "../../components/ui/empty-state";
import { ErrorState } from "../../components/ui/error-state";
import { Skeleton, StatGridSkeleton } from "../../components/ui/skeleton";

const AXIS_TICK = { fill: "currentColor", fontSize: 12 };

const TOOLTIP_STYLE = {
  borderRadius: 12,
  border: "1px solid var(--color-border, #e2e8f0)",
  background: "var(--color-background, #fff)",
  fontSize: 12,
} as const;

const ROLE_COLORS: Record<string, string> = {
  PATIENT: "#6366f1",
  DOCTOR: "#10b981",
  CENTER: "#f59e0b",
  ADMIN: "#8b5cf6",
};

const ROLE_LABELS: Record<string, string> = {
  PATIENT: "Patients",
  DOCTOR: "Doctors",
  CENTER: "Centers",
  ADMIN: "Admins",
};

export function AdminAnalyticsPage() {
  const overview = useAdminOverview();
  const series = useBookingsSeries(90);

  const data = overview.data;

  const roleBreakdown = useMemo(() => {
    if (!data) return [];
    return Object.entries(data.usersByRole ?? {}).map(([role, count]) => ({
      role,
      label: ROLE_LABELS[role] ?? role,
      count,
      color: ROLE_COLORS[role] ?? "#64748b",
    }));
  }, [data]);

  if (overview.isLoading) {
    return (
      <div className="space-y-6">
        <PageHeader title="Analytics" description="Loading platform analytics…" />
        <StatGridSkeleton count={4} />
        <div className="grid gap-5 lg:grid-cols-2">
          <Skeleton className="h-72" />
          <Skeleton className="h-72" />
        </div>
      </div>
    );
  }

  if (overview.error || !data) {
    return (
      <div className="space-y-6">
        <PageHeader title="Analytics" />
        <ErrorState
          message="Could not load analytics."
          onRetry={() => void overview.refetch()}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Analytics"
        description="Platform-wide usage, growth and content volume."
      />

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard index={0} label="Total users" value={data.totalUsers} icon={Users} tone="brand" />
        <StatCard
          index={1}
          label="Appointments"
          value={data.totalAppointments}
          icon={CalendarCheck}
          tone="info"
        />
        <StatCard
          index={2}
          label="Test bookings"
          value={data.totalTestBookings}
          icon={TestTube}
          tone="success"
        />
        <StatCard
          index={3}
          label="Prescriptions"
          value={data.totalPrescriptions}
          icon={Pill}
          tone="warning"
        />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <ChartCard title="Users by role" description="How the platform breaks down by account type.">
          {roleBreakdown.length === 0 ? (
            <div className="flex h-64 items-center justify-center">
              <EmptyState icon={Users} title="No users yet" description="Role distribution appears after sign-ups." />
            </div>
          ) : (
            <div className="h-64 text-muted-foreground">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={roleBreakdown}
                    dataKey="count"
                    nameKey="label"
                    innerRadius={55}
                    outerRadius={90}
                    paddingAngle={3}
                  >
                    {roleBreakdown.map((entry) => (
                      <Cell key={entry.role} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </ChartCard>

        <ChartCard
          title="Appointments vs. test bookings"
          description="Daily volume across the last 90 days."
        >
          {series.isLoading && <Skeleton className="h-64 w-full" />}
          {series.error && (
            <ErrorState
              message="Could not load the series."
              onRetry={() => void series.refetch()}
            />
          )}
          {series.data && series.data.length === 0 && (
            <div className="flex h-64 items-center justify-center">
              <EmptyState
                icon={CalendarCheck}
                title="No data yet"
                description="Daily trends appear once bookings start coming in."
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

        <ChartCard
          title="Content volume"
          description="Records and prescriptions created on the platform."
          className="lg:col-span-2"
        >
          <div className="h-64 text-muted-foreground">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={[
                  { name: "Records", value: data.totalRecords },
                  { name: "Prescriptions", value: data.totalPrescriptions },
                  { name: "Appointments", value: data.totalAppointments },
                  { name: "Test bookings", value: data.totalTestBookings },
                  { name: "Notifications", value: data.totalNotifications ?? 0 },
                ]}
                margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="currentColor" opacity={0.25} />
                <XAxis dataKey="name" tick={AXIS_TICK} stroke="currentColor" opacity={0.5} />
                <YAxis tick={AXIS_TICK} stroke="currentColor" opacity={0.5} allowDecimals={false} />
                <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ fill: "rgba(99,102,241,0.08)" }} />
                <Bar dataKey="value" name="Total" fill="#6366f1" radius={[8, 8, 0, 0]} barSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Active users (30d)"
          value={data.activeUsers ?? 0}
          icon={Users}
          tone="success"
        />
        <StatCard
          label="Verified doctors"
          value={data.verifiedDoctors ?? 0}
          icon={Stethoscope}
          tone="info"
        />
        <StatCard
          label="Medical records"
          value={data.totalRecords}
          icon={Database}
          tone="slate"
        />
        <StatCard
          label="Prescriptions"
          value={data.totalPrescriptions}
          icon={FileText}
          tone="brand"
        />
      </div>
    </div>
  );
}
