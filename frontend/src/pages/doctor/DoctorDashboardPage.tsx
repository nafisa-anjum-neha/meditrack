import { Link } from "react-router-dom";
import {
  CalendarCheck,
  CalendarDays,
  FileText,
  Stethoscope,
  Users,
  ClipboardList,
} from "lucide-react";
import { useDoctorDashboard } from "../../hooks/useDoctors";
import { PageHeader } from "../../components/layout/PageHeader";
import { StatCard } from "../../components/layout/StatCard";
import { Button, buttonVariants } from "../../components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../../components/ui/card";
import { EmptyState } from "../../components/ui/empty-state";
import { ErrorState } from "../../components/ui/error-state";
import { ListSkeleton, StatGridSkeleton } from "../../components/ui/skeleton";
import { StatusBadge } from "../../components/ui/status-badge";
import { formatDateTime, formatDateTimeRange } from "../../lib/format";
import { useAuth } from "../../lib/auth";

export function DoctorDashboardPage() {
  const { user } = useAuth();
  const { data, isLoading, error, refetch } = useDoctorDashboard();

  if (isLoading) {
    return (
      <div className="space-y-6">
        <PageHeader title={`Welcome, Dr. ${user?.firstName ?? ""}`} />
        <StatGridSkeleton count={4} />
        <div className="grid gap-4 lg:grid-cols-2">
          <ListSkeleton count={4} />
          <ListSkeleton count={4} />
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

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome, Dr. ${user?.firstName ?? ""}`}
        description="Your clinic at a glance."
        actions={
          <Link to="/app/availability" className={buttonVariants({ variant: "outline" })}>
            Manage availability
          </Link>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard index={0} label="Today's appointments" value={data.todayAppointments.length} icon={CalendarDays} tone="info" />
        <StatCard
          index={1}
          label="Pending access requests"
          value={data.pendingAccessRequests}
          icon={ClipboardList}
          tone={data.pendingAccessRequests > 0 ? "warning" : "slate"}
        />
        <StatCard index={2} label="Total patients" value={data.totalPatients} icon={Users} tone="brand" />
        <StatCard index={3} label="Appointments this month" value={data.monthAppointments} icon={CalendarCheck} tone="success" />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Upcoming appointments</CardTitle>
              <CardDescription>Next visits on your schedule</CardDescription>
            </div>
            <Link to="/app/appointments" className="text-sm font-medium text-brand-600 hover:underline dark:text-brand-400">
              View all
            </Link>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {data.upcoming.length === 0 && (
              <EmptyState
                icon={CalendarDays}
                title="No upcoming appointments"
                description="Publish availability so patients can book you."
                action={
                  <Link to="/app/availability" className={buttonVariants({ variant: "outline", size: "sm" })}>
                    Set availability
                  </Link>
                }
              />
            )}
            {data.upcoming.slice(0, 5).map((appt) => (
              <Link
                key={appt.id}
                to="/app/appointments"
                className="flex items-center gap-3 rounded-xl border border-border bg-muted/30 px-3.5 py-3 transition-colors hover:bg-muted"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{appt.patientName}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {formatDateTimeRange(appt.startTime, appt.endTime)}
                    {appt.reason ? ` · ${appt.reason}` : ""}
                  </p>
                </div>
                <StatusBadge value={appt.status} />
              </Link>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Recent clinical notes</CardTitle>
              <CardDescription>Notes you've written for patients</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {(data.recentNotes ?? []).length === 0 && (
              <EmptyState
                icon={FileText}
                title="No notes yet"
                description="Open a patient to write your first note."
                action={
                  <Link to="/app/patients" className={buttonVariants({ variant: "outline", size: "sm" })}>
                    View patients
                  </Link>
                }
              />
            )}
            {(data.recentNotes ?? []).slice(0, 5).map((note) => (
              <div key={note.id} className="rounded-xl border border-border bg-muted/30 px-3.5 py-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-sm font-medium">{note.doctorName}</p>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {formatDateTime(note.createdAt)}
                  </span>
                </div>
                <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{note.note}</p>
                {note.followUpDate && (
                  <p className="mt-1 text-xs font-medium text-brand-600 dark:text-brand-400">
                    Follow-up {note.followUpDate}
                  </p>
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <div className="flex flex-wrap gap-3">
        <Link to="/app/patients" className={buttonVariants({})}>
          <Users /> My patients
        </Link>
        <Link to="/app/prescriptions" className={buttonVariants({ variant: "outline" })}>
          <Stethoscope /> Write prescription
        </Link>
        <Button variant="outline" onClick={() => void refetch()}>
          Refresh
        </Button>
      </div>
    </div>
  );
}
