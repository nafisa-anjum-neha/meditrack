import { useMemo, useState } from "react";
import { CalendarPlus, Clock, Trash2 } from "lucide-react";
import { useCreateSlot, useDeleteSlot, useMySlots } from "../../hooks/useDoctors";
import { PageHeader } from "../../components/layout/PageHeader";
import { Button } from "../../components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../../components/ui/card";
import { ConfirmDialog } from "../../components/ui/confirm-dialog";
import { EmptyState } from "../../components/ui/empty-state";
import { ErrorState } from "../../components/ui/error-state";
import { FormField } from "../../components/ui/form-field";
import { Input } from "../../components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../components/ui/select";
import { StatusBadge } from "../../components/ui/status-badge";
import { Skeleton } from "../../components/ui/skeleton";
import { groupSlotsByDay, slotLabel, todayIsoDate, addDaysIsoDate } from "../../lib/format";
import { errorMessage } from "../../lib/api";
import type { Slot } from "../../types/api";

const ALL = "__all__";

export function AvailabilityPage() {
  const [date, setDate] = useState(() => todayIsoDate());
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("17:00");
  const [slotMinutes, setSlotMinutes] = useState("30");
  const [statusFilter, setStatusFilter] = useState(ALL);
  const [deleteTarget, setDeleteTarget] = useState<Slot | null>(null);
  const [formError, setFormError] = useState("");

  const slots = useMySlots({ status: statusFilter === ALL ? undefined : statusFilter });
  const createSlot = useCreateSlot();
  const deleteSlot = useDeleteSlot();

  const grouped = useMemo(() => groupSlotsByDay(slots.data ?? []), [slots.data]);
  const availableCount = (slots.data ?? []).filter((s) => s.status === "AVAILABLE").length;

  async function submit(): Promise<void> {
    setFormError("");
    if (endTime <= startTime) {
      setFormError("End time must be after start time.");
      return;
    }
    try {
      await createSlot.mutateAsync({
        date,
        startTime,
        endTime,
        slotMinutes: Number(slotMinutes) || 30,
      });
    } catch (error) {
      setFormError(errorMessage(error));
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Availability"
        description="Open booking slots — patients see them in real time."
        actions={
          <Button
            variant="outline"
            onClick={() => {
              setDate(addDaysIsoDate(1));
              setStartTime("09:00");
              setEndTime("17:00");
            }}
          >
            <Clock /> Quick setup for tomorrow
          </Button>
        }
      />

      <div className="grid gap-5 lg:grid-cols-3">
        {/* Create slots */}
        <Card className="h-fit">
          <CardHeader>
            <CardTitle>Create slots</CardTitle>
            <CardDescription>Generates one slot every N minutes in the range.</CardDescription>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void submit();
              }}
              className="space-y-4"
            >
              {formError && (
                <p className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700 dark:border-red-950 dark:bg-red-950/40 dark:text-red-300">
                  {formError}
                </p>
              )}
              <FormField htmlFor="slot-date" label="Date" required>
                <Input id="slot-date" type="date" min={todayIsoDate()} value={date} onChange={(e) => setDate(e.target.value)} />
              </FormField>
              <div className="grid grid-cols-2 gap-3">
                <FormField htmlFor="slot-start" label="Start" required>
                  <Input id="slot-start" type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
                </FormField>
                <FormField htmlFor="slot-end" label="End" required>
                  <Input id="slot-end" type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
                </FormField>
              </div>
              <FormField htmlFor="slot-minutes" label="Slot length (minutes)" required>
                <Select value={slotMinutes} onValueChange={setSlotMinutes}>
                  <SelectTrigger id="slot-minutes" aria-label="Slot length">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {["15", "20", "30", "45", "60"].map((value) => (
                      <SelectItem key={value} value={value}>
                        {value} minutes
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>
              <Button type="submit" className="w-full" loading={createSlot.isPending}>
                <CalendarPlus /> Create slots
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Slots table */}
        <div className="space-y-4 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">
              <span className="font-semibold text-foreground">{availableCount}</span> available slot
              {availableCount === 1 ? "" : "s"}
              {slots.data ? ` · ${slots.data.length} total` : ""}
            </p>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-44" aria-label="Filter slots">
                <SelectValue placeholder="All statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>All statuses</SelectItem>
                <SelectItem value="AVAILABLE">Available</SelectItem>
                <SelectItem value="BOOKED">Booked</SelectItem>
                <SelectItem value="CANCELLED">Cancelled</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {slots.isLoading && <Skeleton className="h-64 w-full" />}
          {slots.error && (
            <ErrorState
              message={slots.error instanceof Error ? slots.error.message : "Could not load slots."}
              onRetry={() => void slots.refetch()}
            />
          )}
          {!slots.isLoading && !slots.error && grouped.length === 0 && (
            <EmptyState
              icon={CalendarPlus}
              title="No slots yet"
              description="Create your first batch of slots — patients can book immediately."
            />
          )}

          <div className="space-y-4">
            {grouped.map(({ day, slots: daySlots }) => (
              <Card key={day}>
                <CardHeader>
                  <CardTitle className="text-sm">{day}</CardTitle>
                  <CardDescription>
                    {daySlots.filter((s) => s.status === "AVAILABLE").length} available of{" "}
                    {daySlots.length}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                    {daySlots.map((slot) => (
                      <div
                        key={slot.id}
                        className="flex items-center justify-between gap-1.5 rounded-xl border border-border bg-muted/30 px-2.5 py-2"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">{slotLabel(slot)}</p>
                          <StatusBadge value={slot.status ?? "AVAILABLE"} />
                        </div>
                        {slot.status === "AVAILABLE" && (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(slot)}
                            className="shrink-0 rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-red-600"
                            aria-label="Delete slot"
                          >
                            <Trash2 className="size-4" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Delete this slot?"
        description={deleteTarget ? `${slotLabel(deleteTarget)} will be removed.` : undefined}
        confirmLabel="Delete"
        destructive
        loading={deleteSlot.isPending}
        onConfirm={async () => {
          if (!deleteTarget) return;
          await deleteSlot.mutateAsync(deleteTarget.id);
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}
