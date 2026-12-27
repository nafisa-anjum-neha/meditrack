import { useMemo, useState } from "react";
import { CalendarDays, CalendarX2, CalendarClock, Stethoscope } from "lucide-react";
import { useAppointments, useAppointmentStatus, useRescheduleAppointment } from "../../hooks/useAppointments";
import { useDoctorSlots } from "../../hooks/useDoctors";
import { PageHeader } from "../../components/layout/PageHeader";
import { Button } from "../../components/ui/button";
import { Card } from "../../components/ui/card";
import { ConfirmDialog } from "../../components/ui/confirm-dialog";
import { EmptyState } from "../../components/ui/empty-state";
import { ErrorState } from "../../components/ui/error-state";
import { ListSkeleton } from "../../components/ui/skeleton";
import { StatusBadge } from "../../components/ui/status-badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../../components/ui/tabs";
import { Textarea } from "../../components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../../components/ui/dialog";
import {
  formatDateTimeRange,
  formatDate,
  formatTime,
  groupSlotsByDay,
  slotStart,
  addDaysIsoDate,
  todayIsoDate,
} from "../../lib/format";
import { cn } from "../../lib/utils";
import type { Appointment, Slot } from "../../types/api";

function AppointmentRow({
  appointment,
  onCancel,
  onReschedule,
}: {
  appointment: Appointment;
  onCancel: (appointment: Appointment) => void;
  onReschedule: (appointment: Appointment) => void;
}) {
  const isUpcoming = appointment.status === "SCHEDULED";
  return (
    <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-3">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-950/60 dark:text-brand-300">
          <Stethoscope className="size-5" />
        </div>
        <div className="min-w-0">
          <p className="truncate font-medium">{appointment.doctorName}</p>
          <p className="truncate text-sm text-muted-foreground">
            {appointment.specialization}
          </p>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
            <CalendarDays className="size-3.5" />
            {formatDateTimeRange(appointment.startTime, appointment.endTime)}
          </p>
          {appointment.reason && (
            <p className="mt-1 truncate text-xs text-muted-foreground">Reason: {appointment.reason}</p>
          )}
          {appointment.status === "CANCELLED" && appointment.cancelNote && (
            <p className="mt-1 text-xs text-red-600 dark:text-red-400">Cancel note: {appointment.cancelNote}</p>
          )}
        </div>
      </div>
      <div className="flex items-center gap-2 sm:justify-end">
        <StatusBadge value={appointment.status} />
        {isUpcoming && (
          <>
            <Button variant="outline" size="sm" onClick={() => onReschedule(appointment)}>
              <CalendarClock /> Reschedule
            </Button>
            <Button variant="destructive" size="sm" onClick={() => onCancel(appointment)}>
              <CalendarX2 /> Cancel
            </Button>
          </>
        )}
      </div>
    </Card>
  );
}

export function PatientAppointmentsPage() {
  const upcoming = useAppointments({ status: "SCHEDULED", size: 50 });
  const all = useAppointments({ size: 100 });
  const updateStatus = useAppointmentStatus();
  const reschedule = useRescheduleAppointment();

  const [cancelTarget, setCancelTarget] = useState<Appointment | null>(null);
  const [cancelNote, setCancelNote] = useState("");
  const [rescheduleTarget, setRescheduleTarget] = useState<Appointment | null>(null);
  const [newSlot, setNewSlot] = useState<Slot | null>(null);
  const [rangeEnd, setRangeEnd] = useState(() => addDaysIsoDate(14));

  const slots = useDoctorSlots(
    rescheduleTarget?.doctorId,
    todayIsoDate(),
    rescheduleTarget ? rangeEnd : undefined,
  );
  const grouped = useMemo(() => groupSlotsByDay(slots.data ?? []), [slots.data]);

  const past = useMemo(
    () => (all.data?.content ?? []).filter((a) => a.status !== "SCHEDULED"),
    [all.data],
  );

  async function confirmCancel(): Promise<void> {
    if (!cancelTarget) return;
    await updateStatus.mutateAsync({
      id: cancelTarget.id,
      payload: { status: "CANCELLED", note: cancelNote.trim() || undefined },
    });
    setCancelTarget(null);
    setCancelNote("");
  }

  async function confirmReschedule(): Promise<void> {
    if (!rescheduleTarget || !newSlot) return;
    await reschedule.mutateAsync({ id: rescheduleTarget.id, slotId: newSlot.id });
    setRescheduleTarget(null);
    setNewSlot(null);
    setRangeEnd(addDaysIsoDate(14));
  }

  const loading = upcoming.isLoading || all.isLoading;
  const error = upcoming.error ?? all.error;

  return (
    <div className="space-y-6">
      <PageHeader title="My appointments" description="Upcoming visits and your appointment history." />

      {loading && <ListSkeleton count={5} />}
      {error && (
        <ErrorState
          message={error instanceof Error ? error.message : "Could not load appointments."}
          onRetry={() => {
            void upcoming.refetch();
            void all.refetch();
          }}
        />
      )}

      {!loading && !error && (
        <Tabs defaultValue="upcoming">
          <TabsList>
            <TabsTrigger value="upcoming">Upcoming ({upcoming.data?.totalElements ?? 0})</TabsTrigger>
            <TabsTrigger value="past">Past ({past.length})</TabsTrigger>
          </TabsList>

          <TabsContent value="upcoming" className="space-y-3">
            {(upcoming.data?.content ?? []).length === 0 && (
              <EmptyState
                icon={CalendarDays}
                title="No upcoming appointments"
                description="When you book a visit it will appear here."
              />
            )}
            {(upcoming.data?.content ?? []).map((appt) => (
              <AppointmentRow
                key={appt.id}
                appointment={appt}
                onCancel={(a) => setCancelTarget(a)}
                onReschedule={(a) => {
                  setRescheduleTarget(a);
                  setNewSlot(null);
                  setRangeEnd(addDaysIsoDate(14));
                }}
              />
            ))}
          </TabsContent>

          <TabsContent value="past" className="space-y-3">
            {past.length === 0 && (
              <EmptyState
                icon={CalendarX2}
                title="No past appointments"
                description="Completed and cancelled visits will show up here."
              />
            )}
            {past.map((appt) => (
              <AppointmentRow
                key={appt.id}
                appointment={appt}
                onCancel={() => undefined}
                onReschedule={() => undefined}
              />
            ))}
          </TabsContent>
        </Tabs>
      )}

      {/* Cancel dialog */}
      <ConfirmDialog
        open={cancelTarget !== null}
        onOpenChange={(open) => {
          if (!open) {
            setCancelTarget(null);
            setCancelNote("");
          }
        }}
        title="Cancel appointment?"
        description={
          cancelTarget
            ? `Your visit with ${cancelTarget.doctorName} on ${formatDate(cancelTarget.startTime)} will be cancelled and the slot freed.`
            : undefined
        }
        confirmLabel="Cancel appointment"
        destructive
        loading={updateStatus.isPending}
        onConfirm={() => void confirmCancel()}
      >
        <div className="space-y-1.5">
          <label htmlFor="cancel-note" className="text-sm font-medium">
            Note <span className="text-muted-foreground">(optional)</span>
          </label>
          <Textarea
            id="cancel-note"
            rows={2}
            placeholder="Let the doctor know why…"
            value={cancelNote}
            onChange={(e) => setCancelNote(e.target.value)}
          />
        </div>
      </ConfirmDialog>

      {/* Reschedule dialog */}
      <Dialog
        open={rescheduleTarget !== null}
        onOpenChange={(open) => {
          if (!open) {
            setRescheduleTarget(null);
            setNewSlot(null);
          }
        }}
      >
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Reschedule appointment</DialogTitle>
            <DialogDescription>
              {rescheduleTarget
                ? `Currently ${formatDateTimeRange(rescheduleTarget.startTime, rescheduleTarget.endTime)} — pick a new slot.`
                : undefined}
            </DialogDescription>
          </DialogHeader>

          <div className="mt-scroll max-h-80 space-y-4 overflow-y-auto pr-1">
            {slots.isLoading && <ListSkeleton count={3} />}
            {slots.error && (
              <ErrorState
                message={slots.error instanceof Error ? slots.error.message : "Could not load slots."}
                onRetry={() => void slots.refetch()}
              />
            )}
            {!slots.isLoading && !slots.error && grouped.length === 0 && (
              <EmptyState
                icon={CalendarClock}
                title="No alternative slots"
                description="This doctor has no open slots in the selected range."
                action={
                  <Button variant="outline" size="sm" onClick={() => setRangeEnd((end) => addDaysIsoDateFrom(end, 14))}>
                    Load more days
                  </Button>
                }
              />
            )}
            {grouped.map(({ day, slots: daySlots }) => (
              <div key={day}>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  {formatDate(day)}
                </p>
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                  {daySlots.map((slot) => {
                    const start = slotStart(slot);
                    const selected = newSlot?.id === slot.id;
                    return (
                      <button
                        key={slot.id}
                        type="button"
                        onClick={() => setNewSlot(slot)}
                        className={cn(
                          "rounded-xl border px-2 py-2 text-sm font-medium transition-all",
                          selected
                            ? "border-brand-600 bg-brand-600 text-white"
                            : "border-border bg-card hover:border-brand-400 hover:bg-brand-50 dark:hover:bg-brand-950/50",
                        )}
                      >
                        {start ? formatTime(start) : "—"}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setRescheduleTarget(null)}>
              Keep current slot
            </Button>
            <Button
              disabled={!newSlot}
              loading={reschedule.isPending}
              onClick={() => void confirmReschedule()}
            >
              Confirm new slot
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function addDaysIsoDateFrom(isoDate: string, days: number): string {
  const d = new Date(isoDate);
  d.setDate(d.getDate() + days);
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
}
