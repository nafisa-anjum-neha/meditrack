import { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  CalendarPlus,
  GraduationCap,
  MapPin,
  Stethoscope,
  Wallet,
  X,
} from "lucide-react";
import { useDoctor, useDoctorSlots } from "../../hooks/useDoctors";
import { useCreateAppointment } from "../../hooks/useAppointments";
import { PageHeader } from "../../components/layout/PageHeader";
import { Button } from "../../components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../../components/ui/card";
import { Badge } from "../../components/ui/badge";
import { ErrorState } from "../../components/ui/error-state";
import { Skeleton } from "../../components/ui/skeleton";
import { Textarea } from "../../components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../../components/ui/dialog";
import {
  addDaysIsoDate,
  formatCurrency,
  formatDate,
  formatTime,
  groupSlotsByDay,
  slotStart,
  todayIsoDate,
} from "../../lib/format";
import { cn } from "../../lib/utils";
import type { Slot } from "../../types/api";

export function DoctorDetailPage() {
  const { id } = useParams<{ id: string }>();
  const doctor = useDoctor(id);
  const [rangeEnd, setRangeEnd] = useState(() => addDaysIsoDate(14));
  const slots = useDoctorSlots(id, todayIsoDate(), rangeEnd);
  const createAppointment = useCreateAppointment();

  const [selected, setSelected] = useState<Slot | null>(null);
  const [reason, setReason] = useState("");

  const grouped = useMemo(() => groupSlotsByDay(slots.data ?? []), [slots.data]);

  if (doctor.isLoading) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-8 w-64" />
        <div className="grid gap-5 lg:grid-cols-3">
          <Skeleton className="h-64 lg:col-span-1" />
          <Skeleton className="h-64 lg:col-span-2" />
        </div>
      </div>
    );
  }

  if (doctor.error || !doctor.data) {
    return (
      <ErrorState
        title="Doctor unavailable"
        message={
          doctor.error instanceof Error
            ? doctor.error.message
            : "We couldn't load this doctor's profile."
        }
        onRetry={() => void doctor.refetch()}
      />
    );
  }

  const d = doctor.data;

  async function book(): Promise<void> {
    if (!selected) return;
    try {
      await createAppointment.mutateAsync({ slotId: selected.id, reason: reason.trim() || undefined });
      setSelected(null);
      setReason("");
      void slots.refetch();
    } catch {
      /* toast handled in the mutation */
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        back
        title={`Dr. ${d.firstName} ${d.lastName}`}
        description={d.specialization}
        actions={
          d.nextAvailableSlots && d.nextAvailableSlots.length > 0 ? (
            <Badge variant="success">
              Next available {formatTime(d.nextAvailableSlots[0])}
            </Badge>
          ) : null
        }
      />

      <div className="grid gap-5 lg:grid-cols-3">
        {/* Profile */}
        <Card className="h-fit">
          <CardContent className="p-5">
            <div className="flex items-center gap-3">
              <div className="flex size-14 items-center justify-center rounded-2xl bg-brand-100 text-lg font-semibold text-brand-700 dark:bg-brand-900 dark:text-brand-200">
                {d.firstName.charAt(0)}
                {d.lastName.charAt(0)}
              </div>
              <div>
                <p className="font-semibold">Dr. {d.firstName} {d.lastName}</p>
                <p className="text-sm text-brand-600 dark:text-brand-400">{d.specialization}</p>
              </div>
            </div>

            <dl className="mt-5 space-y-3 text-sm">
              <div className="flex items-start gap-2.5">
                <GraduationCap className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                <div>
                  <dt className="sr-only">Qualifications</dt>
                  <dd>{d.qualifications}</dd>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Stethoscope className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                <div>
                  <dt className="sr-only">Experience</dt>
                  <dd>{d.experienceYears} years of experience</dd>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                <div>
                  <dt className="sr-only">Clinic</dt>
                  <dd>
                    {d.clinicName || "Clinic not specified"}
                    {d.city ? ` · ${d.city}` : ""}
                    {d.address ? <span className="block text-muted-foreground">{d.address}</span> : null}
                  </dd>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Wallet className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                <div>
                  <dt className="sr-only">Fee</dt>
                  <dd>{d.consultationFee !== undefined ? `${formatCurrency(d.consultationFee)} consultation fee` : "Fee not specified"}</dd>
                </div>
              </div>
            </dl>

            {d.bio && (
              <p className="mt-4 border-t border-border pt-4 text-sm leading-relaxed text-muted-foreground">
                {d.bio}
              </p>
            )}
          </CardContent>
        </Card>

        {/* Slots */}
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-start justify-between gap-3">
            <div>
              <CardTitle>Book an appointment</CardTitle>
              <CardDescription>
                Live availability for the next {Math.round(
                  (new Date(rangeEnd).getTime() - new Date(todayIsoDate()).getTime()) / 86_400_000,
                )}{" "}
                days — pick a slot to continue.
              </CardDescription>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setRangeEnd((end) => addDaysIsoDateFrom(end, 14))}
              loading={slots.isFetching}
            >
              +14 days
            </Button>
          </CardHeader>
          <CardContent>
            {slots.isLoading && (
              <div className="space-y-3">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-2/3" />
              </div>
            )}
            {slots.error && (
              <ErrorState
                message={slots.error instanceof Error ? slots.error.message : "Could not load slots."}
                onRetry={() => void slots.refetch()}
              />
            )}
            {!slots.isLoading && !slots.error && grouped.length === 0 && (
              <div className="rounded-2xl border border-dashed border-border px-6 py-12 text-center">
                <p className="text-sm font-medium">No slots published yet</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  This doctor hasn't opened availability for the selected range.
                </p>
                <Button variant="outline" size="sm" className="mt-4" onClick={() => void slots.refetch()}>
                  Check again
                </Button>
              </div>
            )}

            <div className="mt-scroll max-h-[26rem] space-y-5 overflow-y-auto pr-1">
              {grouped.map(({ day, slots: daySlots }) => (
                <div key={day}>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    {formatDate(day)}
                  </p>
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-5">
                    {daySlots.map((slot) => {
                      const start = slotStart(slot);
                      const isSelected = selected?.id === slot.id;
                      return (
                        <button
                          key={slot.id}
                          type="button"
                          onClick={() => setSelected(slot)}
                          className={cn(
                            "rounded-xl border px-2 py-2 text-sm font-medium transition-all",
                            isSelected
                              ? "border-brand-600 bg-brand-600 text-white shadow-sm"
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
          </CardContent>
        </Card>
      </div>

      {/* Booking dialog */}
      <Dialog open={selected !== null} onOpenChange={(open) => !open && setSelected(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Confirm appointment</DialogTitle>
            <DialogDescription>
              {selected && slotStart(selected)
                ? `${formatDate(slotStart(selected))} at ${formatTime(slotStart(selected))} with Dr. ${d.firstName} ${d.lastName}`
                : "Review your booking details."}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="rounded-xl bg-muted/60 px-4 py-3 text-sm">
              <p className="font-medium">Consultation fee</p>
              <p className="text-muted-foreground">
                {d.consultationFee !== undefined ? formatCurrency(d.consultationFee) : "Not specified"}
              </p>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="reason" className="text-sm font-medium">
                Reason for visit <span className="text-muted-foreground">(optional)</span>
              </label>
              <Textarea
                id="reason"
                rows={3}
                placeholder="Briefly describe what you'd like to discuss…"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSelected(null)}>
              <X /> Cancel
            </Button>
            <Button onClick={() => void book()} loading={createAppointment.isPending}>
              <CalendarPlus /> Book appointment
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <p className="text-center text-sm text-muted-foreground">
        Looking for someone else?{" "}
        <Link to="/app/find-doctors" className="font-medium text-brand-600 hover:underline dark:text-brand-400">
          Back to search
        </Link>
      </p>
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
