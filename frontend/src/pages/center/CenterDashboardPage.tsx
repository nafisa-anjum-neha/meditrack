import { Link } from "react-router-dom";
import {
  ArrowRight,
  CalendarCheck,
  ClipboardList,
  FlaskConical,
  IndianRupee,
  PackageCheck,
  Upload,
} from "lucide-react";
import { useBookings, useCenterAnalytics } from "../../hooks/useCenters";
import { PageHeader } from "../../components/layout/PageHeader";
import { StatCard } from "../../components/layout/StatCard";
import { buttonVariants } from "../../components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../../components/ui/card";
import { EmptyState } from "../../components/ui/empty-state";
import { ErrorState } from "../../components/ui/error-state";
import { StatGridSkeleton, TableSkeleton } from "../../components/ui/skeleton";
import { StatusBadge } from "../../components/ui/status-badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../../components/ui/table";
import { formatCurrency, formatDateTime } from "../../lib/format";
import { cn } from "../../lib/utils";

const QUICK_LINKS = [
  { to: "/app/catalog", label: "Catalog", description: "Categories & tests", icon: FlaskConical },
  { to: "/app/slots", label: "Slots", description: "Collection timings", icon: CalendarCheck },
  { to: "/app/bookings", label: "Bookings", description: "Manage sample flow", icon: ClipboardList },
  { to: "/app/analytics", label: "Analytics", description: "Revenue & trends", icon: IndianRupee },
];

export function CenterDashboardPage() {
  const analytics = useCenterAnalytics();
  const bookings = useBookings({ size: 5 });

  const data = analytics.data;
  const recent = bookings.data?.content ?? [];
  const reportPending = data?.byStatus?.SAMPLE_COLLECTED ?? 0;

  if (analytics.isLoading) {
    return (
      <div className="space-y-6">
        <PageHeader title="Dashboard" description="Loading your center's overview…" />
        <StatGridSkeleton count={4} />
        <TableSkeleton rows={5} />
      </div>
    );
  }

  if (analytics.error || !data) {
    return (
      <div className="space-y-6">
        <PageHeader title="Dashboard" />
        <ErrorState
          message="Could not load your center dashboard."
          onRetry={() => void analytics.refetch()}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard"
        description="Bookings, revenue and pending work at a glance."
        actions={
          <Link className={cn(buttonVariants({ variant: "outline" }))} to="/app/bookings">
            <Upload /> Manage bookings
          </Link>
        }
      />

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard index={0} label="Total bookings" value={data.totalBookings} icon={ClipboardList} tone="brand" />
        <StatCard
          index={1}
          label="Revenue"
          value={formatCurrency(data.revenue)}
          icon={IndianRupee}
          tone="success"
        />
        <StatCard
          index={2}
          label="Samples awaiting reports"
          value={reportPending}
          icon={Upload}
          tone={reportPending > 0 ? "warning" : "slate"}
        />
        <StatCard
          index={3}
          label="Completed"
          value={data.byStatus?.COMPLETED ?? 0}
          icon={PackageCheck}
          tone="info"
        />
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Recent bookings</CardTitle>
            <CardDescription>The latest activity at your center.</CardDescription>
          </CardHeader>
          <CardContent>
            {bookings.isLoading && <TableSkeleton rows={5} />}
            {bookings.error && (
              <ErrorState
                message="Could not load bookings."
                onRetry={() => void bookings.refetch()}
              />
            )}
            {!bookings.isLoading && !bookings.error && recent.length === 0 && (
              <EmptyState
                icon={ClipboardList}
                title="No bookings yet"
                description="Create slots and publish tests — bookings will appear here."
              />
            )}
            {recent.length > 0 && (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Patient</TableHead>
                    <TableHead>Test</TableHead>
                    <TableHead>Scheduled</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {recent.map((booking) => (
                    <TableRow key={booking.id}>
                      <TableCell className="font-medium">{booking.patientName}</TableCell>
                      <TableCell className="text-muted-foreground">{booking.testName}</TableCell>
                      <TableCell className="text-muted-foreground">
                        {formatDateTime(booking.scheduledStart)}
                      </TableCell>
                      <TableCell>
                        <StatusBadge value={booking.status} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
            <div className="mt-4 flex justify-end">
              <Link
                className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}
                to="/app/bookings"
              >
                View all bookings <ArrowRight />
              </Link>
            </div>
          </CardContent>
        </Card>

        <Card className="h-fit">
          <CardHeader>
            <CardTitle>Quick actions</CardTitle>
            <CardDescription>Everything your center manages.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {QUICK_LINKS.map(({ to, label, description, icon: Icon }) => (
              <Link
                key={to}
                to={to}
                className="flex items-center gap-3 rounded-xl border border-border px-3.5 py-3 transition-colors hover:border-brand-300 hover:bg-brand-50/60 dark:hover:border-brand-800 dark:hover:bg-brand-950/40"
              >
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600 dark:bg-brand-950/60 dark:text-brand-300">
                  <Icon className="size-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">{label}</span>
                  <span className="block truncate text-xs text-muted-foreground">{description}</span>
                </span>
                <ArrowRight className="size-4 text-muted-foreground" />
              </Link>
            ))}
          </CardContent>
        </Card>
      </div>

      {data.totalBookings === 0 && (
        <Card>
          <CardContent className="py-8">
            <EmptyState
              icon={FlaskConical}
              title="Get your center ready"
              description="Add test categories, publish your test catalog and open booking slots."
              action={
                <Link className={cn(buttonVariants())} to="/app/catalog">
                  Set up catalog
                </Link>
              }
            />
          </CardContent>
        </Card>
      )}
    </div>
  );
}
