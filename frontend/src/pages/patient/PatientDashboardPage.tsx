import { Link } from "react-router-dom";
import {
  Bell,
  CalendarClock,
  CalendarPlus,
  ChevronRight,
  FileText,
  Pill,
  ShieldCheck,
  Stethoscope,
} from "lucide-react";
import { useAuth } from "../../lib/auth";
import { usePatientDashboard } from "../../hooks/usePatients";
import { PageHeader } from "../../components/layout/PageHeader";
import { StatCard } from "../../components/layout/StatCard";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../../components/ui/card";
import { buttonVariants } from "../../components/ui/button";
import { EmptyState } from "../../components/ui/empty-state";import { ErrorState } from "../../components/ui/error-state";
import { ListSkeleton, StatGridSkeleton } from "../../components/ui/skeleton";
import { StatusBadge } from "../../components/ui/status-badge";
import { formatDate, formatDateTimeRange } from "../../lib/format";

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

export function PatientDashboardPage() {
  const { user } = useAuth();
  const { data, isLoading, error, refetch } = usePatientDashboard();

  if (isLoading) {
    return (
      <div className="space-y-6">
        <PageHeader title={`${greeting()}, ${user?.firstName ?? "there"}`} />
        <StatGridSkeleton />
        <div className="grid gap-4 lg:grid-cols-2">
          <ListSkeleton count={3} />
          <ListSkeleton count={3} />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <ErrorState
        message={error instanceof Error ? error.message : "Could not load your dashboard."}
        onRetry={() => void refetch()}
      />
    );
  }

  const upcoming = data.upcomingAppointments.slice(0, 4);
  const recentRecords = data.recentRecords.slice(0, 5);

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${greeting()}, ${user?.firstName ?? "there"}`}
        description="Here's the latest across your health record."
        actions={
          <Link to="/app/find-doctors" className={buttonVariants({})}>
            <CalendarPlus /> Book appointment
          </Link>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          index={0}
          label="Upcoming appointments"
          value={data.upcomingAppointments.length}
          icon={CalendarClock}
          tone="info"
          hint={data.upcomingAppointments[0] ? `Next on ${formatDate(data.upcomingAppointments[0].startTime)}` : "Nothing scheduled yet"}
        />
        <StatCard index={1} label="Active prescriptions" value={data.activePrescriptions} icon={Pill} tone="brand" />
        <StatCard index={2} label="Unread notifications" value={data.unreadNotifications} icon={Bell} tone="warning" />
        <StatCard index={3} label="Pending access requests" value={data.pendingAccessRequests} icon={ShieldCheck} tone={data.pendingAccessRequests > 0 ? "danger" : "slate"} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Upcoming appointments */}
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Upcoming appointments</CardTitle>
              <CardDescription>Your next visits with doctors</CardDescription>
            </div>
            <Link to="/app/appointments" className="text-sm font-medium text-brand-600 hover:underline dark:text-brand-400">
              View all
            </Link>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {upcoming.length === 0 && (
              <EmptyState
                icon={Stethoscope}
                title="No upcoming appointments"
                description="Find a specialist and book your first visit."
                action={
                  <Link to="/app/find-doctors" className={buttonVariants({ variant: "outline", size: "sm" })}>
                    Find doctors
                  </Link>
                }
              />
            )}
            {upcoming.map((appt) => (
              <Link
                key={appt.id}
                to="/app/appointments"
                className="flex items-center gap-3 rounded-xl border border-border bg-muted/30 px-3.5 py-3 transition-colors hover:bg-muted"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{appt.doctorName}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {appt.specialization} · {formatDateTimeRange(appt.startTime, appt.endTime)}
                  </p>
                </div>
                <StatusBadge value={appt.status} />
                <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
              </Link>
            ))}
          </CardContent>
        </Card>

        {/* Follow-up + recent records */}
        <div className="space-y-4">
          <Card className={data.nextFollowUp ? "border-brand-200 bg-brand-50/50 dark:border-brand-900 dark:bg-brand-950/30" : undefined}>
            <CardHeader className="flex-row items-center gap-3">
              <div className="flex size-9 items-center justify-center rounded-xl bg-brand-100 text-brand-700 dark:bg-brand-900 dark:text-brand-200">
                <CalendarClock className="size-4" />
              </div>
              <div>
                <CardTitle>Next follow-up</CardTitle>
                <CardDescription>
                  {data.nextFollowUp
                    ? `${formatDate(data.nextFollowUp.date)} with ${data.nextFollowUp.doctorName}`
                    : "No follow-up scheduled"}
                </CardDescription>
              </div>
            </CardHeader>
          </Card>

          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <div>
                <CardTitle>Recent records</CardTitle>
                <CardDescription>Latest files in your record</CardDescription>
              </div>
              <Link to="/app/records" className="text-sm font-medium text-brand-600 hover:underline dark:text-brand-400">
                View all
              </Link>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {recentRecords.length === 0 && (
                <EmptyState
                  icon={FileText}
                  title="No records yet"
                  description="Upload a lab report or prescription to get started."
                  action={
                    <Link to="/app/records" className={buttonVariants({ variant: "outline", size: "sm" })}>
                      Upload record
                    </Link>
                  }
                />
              )}
              {recentRecords.map((record) => (
                <div
                  key={record.id}
                  className="flex items-center gap-3 rounded-xl border border-border bg-muted/30 px-3.5 py-2.5"
                >
                  <FileText className="size-4 shrink-0 text-brand-600 dark:text-brand-400" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{record.title}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {formatDate(record.dateOccurred ?? record.createdAt)} · v{record.version}
                    </p>
                  </div>
                  <StatusBadge value={record.category} />
                </div>
              ))}
            </CardContent>
          </Card>

          <Link to="/app/records" className={buttonVariants({ variant: "outline", className: "w-full" })}>
            Manage your medical records <ChevronRight className="size-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
