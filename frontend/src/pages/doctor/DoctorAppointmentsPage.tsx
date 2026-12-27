import { useState } from "react";
import { CheckCircle2, CalendarDays, Pill, UserX, XCircle } from "lucide-react";
import {
  useAppointmentStatus,
  useAppointments,
} from "../../hooks/useAppointments";
import { PageHeader } from "../../components/layout/PageHeader";
import { Button } from "../../components/ui/button";
import { Card } from "../../components/ui/card";
import { ConfirmDialog } from "../../components/ui/confirm-dialog";
import { EmptyState } from "../../components/ui/empty-state";
import { ErrorState } from "../../components/ui/error-state";
import { ListSkeleton } from "../../components/ui/skeleton";
import { StatusBadge } from "../../components/ui/status-badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../components/ui/select";
import { Textarea } from "../../components/ui/input";
import { PrescribeDialog } from "./PrescribeDialog";
import { formatDateTimeRange } from "../../lib/format";
import type { Appointment, AppointmentStatus } from "../../types/api";

const ALL = "__all__";

type ActionKind = "COMPLETED" | "NO_SHOW" | "CANCELLED";

export function DoctorAppointmentsPage() {
  const [status, setStatus] = useState<AppointmentStatus | typeof ALL>(ALL);
  const appointments = useAppointments({
    status: status === ALL ? undefined : status,
    size: 50,
  });
  const updateStatus = useAppointmentStatus();

  const [actionTarget, setActionTarget] = useState<{ appointment: Appointment; kind: ActionKind } | null>(null);
  const [note, setNote] = useState("");
  const [prescribeTarget, setPrescribeTarget] = useState<Appointment | null>(null);

  const content = appointments.data?.content ?? [];

  async function confirmAction(): Promise<void> {
    if (!actionTarget) return;
    await updateStatus.mutateAsync({
      id: actionTarget.appointment.id,
      payload: { status: actionTarget.kind, note: note.trim() || undefined },
    });
    setActionTarget(null);
    setNote("");
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Appointments" description="Your schedule — complete, no-show or cancel visits." />

      <div className="flex justify-end">
        <Select
          value={status}
          onValueChange={(value) => setStatus(value as AppointmentStatus | typeof ALL)}
        >
          <SelectTrigger className="w-48" aria-label="Filter by status">
            <SelectValue placeholder="All statuses" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All statuses</SelectItem>
            {(["SCHEDULED", "COMPLETED", "CANCELLED", "NO_SHOW"] as AppointmentStatus[]).map((value) => (
              <SelectItem key={value} value={value}>
                {value.replace("_", " ").toLowerCase()}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {appointments.isLoading && <ListSkeleton count={6} />}
      {appointments.error && (
        <ErrorState
          message={
            appointments.error instanceof Error
              ? appointments.error.message
              : "Could not load appointments."
          }
          onRetry={() => void appointments.refetch()}
        />
      )}
      {!appointments.isLoading && !appointments.error && content.length === 0 && (
        <EmptyState
          icon={CalendarDays}
          title="No appointments"
          description="Publish availability so patients can book with you."
        />
      )}

      <div className="space-y-3">
        {content.map((appointment) => (
          <Card key={appointment.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 font-semibold text-brand-700 dark:bg-brand-950/60 dark:text-brand-300">
                {appointment.patientName.charAt(0)}
              </div>
              <div className="min-w-0">
                <p className="truncate font-medium">{appointment.patientName}</p>
                <p className="text-xs text-muted-foreground">
                  {formatDateTimeRange(appointment.startTime, appointment.endTime)}
                </p>
                {appointment.reason && (
                  <p className="mt-0.5 truncate text-xs text-muted-foreground">
                    Reason: {appointment.reason}
                  </p>
                )}
                {appointment.cancelNote && (
                  <p className="mt-0.5 truncate text-xs text-red-600 dark:text-red-400">
                    Note: {appointment.cancelNote}
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 sm:justify-end">
              <StatusBadge value={appointment.status} />
              {appointment.status === "SCHEDULED" && (
                <>
                  <Button
                    variant="success"
                    size="sm"
                    onClick={() => setActionTarget({ appointment, kind: "COMPLETED" })}
                  >
                    <CheckCircle2 /> Complete
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setActionTarget({ appointment, kind: "NO_SHOW" })}
                  >
                    <UserX /> No-show
                  </Button>
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={() => setActionTarget({ appointment, kind: "CANCELLED" })}
                  >
                    <XCircle /> Cancel
                  </Button>
                </>
              )}
              {appointment.status === "COMPLETED" && (
                <Button size="sm" onClick={() => setPrescribeTarget(appointment)}>
                  <Pill /> Prescribe
                </Button>
              )}
            </div>
          </Card>
        ))}
      </div>

      <ConfirmDialog
        open={actionTarget !== null}
        onOpenChange={(open) => {
          if (!open) {
            setActionTarget(null);
            setNote("");
          }
        }}
        title={
          actionTarget?.kind === "COMPLETED"
            ? "Complete appointment?"
            : actionTarget?.kind === "NO_SHOW"
              ? "Mark as no-show?"
              : "Cancel appointment?"
        }
        description={
          actionTarget
            ? `${actionTarget.appointment.patientName} · ${formatDateTimeRange(
                actionTarget.appointment.startTime,
                actionTarget.appointment.endTime,
              )}`
            : undefined
        }
        confirmLabel={
          actionTarget?.kind === "COMPLETED"
            ? "Complete"
            : actionTarget?.kind === "NO_SHOW"
              ? "Mark no-show"
              : "Cancel visit"
        }
        destructive={actionTarget?.kind !== "COMPLETED"}
        loading={updateStatus.isPending}
        onConfirm={() => void confirmAction()}
      >
        <div className="space-y-1.5">
          <label htmlFor="appt-note" className="text-sm font-medium">
            Note <span className="text-muted-foreground">(optional)</span>
          </label>
          <Textarea
            id="appt-note"
            rows={2}
            placeholder="Outcome, advice, follow-up…"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </div>
      </ConfirmDialog>

      <PrescribeDialog
        open={prescribeTarget !== null}
        onOpenChange={(open) => !open && setPrescribeTarget(null)}
        patientId={prescribeTarget?.patientId ?? ""}
        patientName={prescribeTarget?.patientName ?? ""}
        appointmentId={prescribeTarget?.id}
      />
    </div>
  );
}
