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
import { Activity, IndianRupee, PackageCheck, TrendingUp } from "lucide-react";
import { useCenterAnalytics } from "../../hooks/useCenters";
import { PageHeader } from "../../components/layout/PageHeader";
import { StatCard } from "../../components/layout/StatCard";
import { ChartCard } from "../../components/layout/ChartCard";
import { EmptyState } from "../../components/ui/empty-state";
import { ErrorState } from "../../components/ui/error-state";
import { StatGridSkeleton } from "../../components/ui/skeleton";
import { formatCurrency } from "../../lib/format";

const STATUS_COLORS: Record<string, string> = {
  BOOKED: "#3b82f6",
  SAMPLE_COLLECTED: "#f59e0b",
  REPORT_READY: "#8b5cf6",
  COMPLETED: "#10b981",
  CANCELLED: "#94a3b8",
  REJECTED: "#ef4444",
};

const STATUS_LABEL: Record<string, string> = {
  BOOKED: "Booked",
  SAMPLE_COLLECTED: "Sample collected",
  REPORT_READY: "Report ready",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
  REJECTED: "Rejected",
};

const AXIS_TICK = { fill: "currentColor", fontSize: 12 };

const TOOLTIP_STYLE = {
  borderRadius: 12,
  border: "1px solid var(--color-border, #e2e8f0)",
  background: "var(--color-background, #fff)",
  fontSize: 12,
} as const;

export function AnalyticsPage() {
  const analytics = useCenterAnalytics();
  const data = analytics.data;

  const statusBreakdown = useMemo(() => {
    if (!data) return [];
    return Object.entries(data.byStatus ?? {})
      .map(([status, count]) => ({
        status,
        label: STATUS_LABEL[status] ?? status,
        count,
        color: STATUS_COLORS[status] ?? "#64748b",
      }))
      .filter((entry) => entry.count > 0);
  }, [data]);

  if (analytics.isLoading) {
    return (
      <div className="space-y-6">
        <PageHeader title="Analytics" description="Loading your center's performance…" />
        <StatGridSkeleton count={4} />
      </div>
    );
  }

  if (analytics.error || !data) {
    return (
      <div className="space-y-6">
        <PageHeader title="Analytics" />
        <ErrorState
          message="Could not load analytics."
          onRetry={() => void analytics.refetch()}
        />
      </div>
    );
  }

  const completed = data.byStatus?.COMPLETED ?? 0;
  const cancelled = (data.byStatus?.CANCELLED ?? 0) + (data.byStatus?.REJECTED ?? 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Analytics"
        description="Bookings, revenue and your most demanded tests."
      />

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard index={0} label="Total bookings" value={data.totalBookings} icon={Activity} tone="brand" />
        <StatCard index={1} label="Revenue" value={formatCurrency(data.revenue)} icon={IndianRupee} tone="success" />
        <StatCard index={2} label="Completed" value={completed} icon={PackageCheck} tone="info" />
        <StatCard
          index={3}
          label="Cancelled / rejected"
          value={cancelled}
          icon={TrendingUp}
          tone={cancelled > 0 ? "warning" : "slate"}
        />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <ChartCard
          title="Monthly bookings & revenue"
          description="Booking volume month by month."
        >
          {data.monthSeries.length === 0 ? (
            <div className="flex h-64 items-center justify-center">
              <EmptyState
                icon={TrendingUp}
                title="No data yet"
                description="Monthly trends appear once you start taking bookings."
              />
            </div>
          ) : (
            <div className="h-64 text-muted-foreground">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data.monthSeries} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="currentColor" opacity={0.25} />
                  <XAxis dataKey="month" tick={AXIS_TICK} stroke="currentColor" opacity={0.5} />
                  <YAxis tick={AXIS_TICK} stroke="currentColor" opacity={0.5} allowDecimals={false} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Line
                    type="monotone"
                    dataKey="bookings"
                    name="Bookings"
                    stroke="#6366f1"
                    strokeWidth={2.5}
                    dot={{ r: 3 }}
                    activeDot={{ r: 5 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </ChartCard>

        <ChartCard title="Revenue trend" description="Monthly revenue collected.">
          {data.monthSeries.length === 0 ? (
            <div className="flex h-64 items-center justify-center">
              <EmptyState
                icon={IndianRupee}
                title="No revenue yet"
                description="Revenue is recorded when bookings complete."
              />
            </div>
          ) : (
            <div className="h-64 text-muted-foreground">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data.monthSeries} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="currentColor" opacity={0.25} />
                  <XAxis dataKey="month" tick={AXIS_TICK} stroke="currentColor" opacity={0.5} />
                  <YAxis
                    tick={AXIS_TICK}
                    stroke="currentColor"
                    opacity={0.5}
                    tickFormatter={(value: number) =>
                      value >= 1000 ? `${Math.round(value / 1000)}k` : String(value)
                    }
                  />
                  <Tooltip
                    contentStyle={TOOLTIP_STYLE}
                    formatter={(value) => formatCurrency(Number(value))}
                  />
                  <Line
                    type="monotone"
                    dataKey="revenue"
                    name="Revenue"
                    stroke="#10b981"
                    strokeWidth={2.5}
                    dot={{ r: 3 }}
                    activeDot={{ r: 5 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </ChartCard>

        <ChartCard title="Bookings by status" description="Where your bookings currently stand.">
          {statusBreakdown.length === 0 ? (
            <div className="flex h-64 items-center justify-center">
              <EmptyState
                icon={Activity}
                title="No bookings yet"
                description="Status distribution appears with your first bookings."
              />
            </div>
          ) : (
            <div className="h-64 text-muted-foreground">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={statusBreakdown}
                    dataKey="count"
                    nameKey="label"
                    innerRadius={55}
                    outerRadius={90}
                    paddingAngle={3}
                  >
                    {statusBreakdown.map((entry) => (
                      <Cell key={entry.status} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </ChartCard>

        <ChartCard title="Top tests" description="Most booked tests at your center.">
          {data.topTests.length === 0 ? (
            <div className="flex h-64 items-center justify-center">
              <EmptyState
                icon={TrendingUp}
                title="No test data yet"
                description="Your most booked tests will appear here."
              />
            </div>
          ) : (
            <div className="h-64 text-muted-foreground">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.topTests} layout="vertical" margin={{ top: 8, right: 16, left: 8, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="currentColor" opacity={0.25} />
                  <XAxis type="number" tick={AXIS_TICK} stroke="currentColor" opacity={0.5} allowDecimals={false} />
                  <YAxis
                    type="category"
                    dataKey="name"
                    tick={AXIS_TICK}
                    stroke="currentColor"
                    opacity={0.5}
                    width={110}
                  />
                  <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ fill: "rgba(99,102,241,0.08)" }} />
                  <Bar dataKey="count" name="Bookings" fill="#6366f1" radius={[0, 8, 8, 0]} barSize={18} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </ChartCard>
      </div>
    </div>
  );
}
