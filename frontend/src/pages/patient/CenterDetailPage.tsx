import { useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import { CalendarPlus, FlaskConical, MapPin, Search } from "lucide-react";
import {
  useCenter,
  useCenterSlots,
  useCenterTests,
  useCreateTestBooking,
} from "../../hooks/useCenters";
import { PageHeader } from "../../components/layout/PageHeader";
import { Button } from "../../components/ui/button";
import { Card, CardContent } from "../../components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../../components/ui/dialog";
import { EmptyState } from "../../components/ui/empty-state";
import { ErrorState } from "../../components/ui/error-state";
import { Input, Textarea } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import { Skeleton } from "../../components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../components/ui/select";
import {
  formatCurrency,
  formatTime,
  groupSlotsByDay,
  slotStart,
} from "../../lib/format";
import { cn } from "../../lib/utils";
import type { DiagnosticTest, Slot } from "../../types/api";

const ALL = "__all__";

export function CenterDetailPage() {
  const { id } = useParams<{ id: string }>();
  const center = useCenter(id);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState(ALL);
  const tests = useCenterTests(id, { search: search || undefined });
  const slots = useCenterSlots(id);
  const createBooking = useCreateTestBooking();

  const [testTarget, setTestTarget] = useState<DiagnosticTest | null>(null);
  const [slotTarget, setSlotTarget] = useState<Slot | null>(null);
  const [notes, setNotes] = useState("");

  const categories = useMemo(() => {
    const names = new Set<string>();
    for (const test of tests.data ?? []) {
      if (test.categoryName) names.add(test.categoryName);
    }
    return [...names].sort();
  }, [tests.data]);

  const visibleTests = useMemo(
    () =>
      (tests.data ?? []).filter((test) => {
        if (category !== ALL && test.categoryName !== category) return false;
        return true;
      }),
    [tests.data, category],
  );

  const groupedSlots = useMemo(() => groupSlotsByDay(slots.data ?? []), [slots.data]);

  async function book(): Promise<void> {
    if (!testTarget || !slotTarget) return;
    try {
      await createBooking.mutateAsync({
        testId: testTarget.id,
        slotId: slotTarget.id,
        notes: notes.trim() || undefined,
      });
      setTestTarget(null);
      setSlotTarget(null);
      setNotes("");
      void slots.refetch();
    } catch {
      /* toast handled in the mutation */
    }
  }

  if (center.isLoading) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-8 w-72" />
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (center.error || !center.data) {
    return (
      <ErrorState
        title="Center unavailable"
        message={center.error instanceof Error ? center.error.message : "We couldn't load this center."}
        onRetry={() => void center.refetch()}
      />
    );
  }

  const c = center.data;

  return (
    <div className="space-y-6">
      <PageHeader back title={c.centerName} description={c.city ? `Located in ${c.city}` : undefined} />

      <Card>
        <CardContent className="p-5">
          <div className="flex flex-wrap items-start gap-4">
            <div className="flex size-14 items-center justify-center rounded-2xl bg-brand-100 text-brand-700 dark:bg-brand-900 dark:text-brand-200">
              <FlaskConical className="size-6" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                <MapPin className="size-4" />
                {c.address || "Address not specified"}
                {c.city ? ` · ${c.city}` : ""}
              </p>
              <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
                {c.description || "No description provided."}
              </p>
              {c.licenseNumber && (
                <p className="mt-2 text-xs text-muted-foreground">License: {c.licenseNumber}</p>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Filters */}
      <div className="grid gap-3 rounded-2xl border border-border bg-card p-4 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label htmlFor="test-search">Search tests</Label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="test-search"
              placeholder="Test name or code…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label>Category</Label>
          <Select value={category} onValueChange={setCategory}>
            <SelectTrigger aria-label="Test category">
              <SelectValue placeholder="All categories" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All categories</SelectItem>
              {categories.map((name) => (
                <SelectItem key={name} value={name}>
                  {name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex items-end">
          <Button
            variant="outline"
            className="w-full"
            onClick={() => {
              setSearch("");
              setCategory(ALL);
            }}
          >
            Reset
          </Button>
        </div>
      </div>

      {/* Tests */}
      {tests.isLoading && <Skeleton className="h-56 w-full" />}
      {tests.error && (
        <ErrorState
          message={tests.error instanceof Error ? tests.error.message : "Could not load tests."}
          onRetry={() => void tests.refetch()}
        />
      )}
      {!tests.isLoading && !tests.error && visibleTests.length === 0 && (
        <EmptyState
          icon={FlaskConical}
          title="No tests available"
          description="This center hasn't published tests matching your filters."
        />
      )}

      {visibleTests.length > 0 && (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {visibleTests.map((test) => (
            <Card key={test.id} className="flex flex-col p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate font-semibold">{test.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {test.code}
                    {test.categoryName ? ` · ${test.categoryName}` : ""}
                  </p>
                </div>
                <span className="shrink-0 rounded-lg bg-brand-50 px-2 py-1 text-sm font-semibold text-brand-700 dark:bg-brand-950/60 dark:text-brand-300">
                  {formatCurrency(test.price)}
                </span>
              </div>
              {test.durationMinutes ? (
                <p className="mt-2 text-xs text-muted-foreground">~{test.durationMinutes} min</p>
              ) : null}
              {test.preparationInstructions && (
                <p className="mt-2 line-clamp-2 text-xs text-muted-foreground">
                  Prep: {test.preparationInstructions}
                </p>
              )}
              <Button
                className="mt-4 w-full"
                size="sm"
                disabled={!test.active}
                onClick={() => {
                  setTestTarget(test);
                  setSlotTarget(null);
                }}
              >
                <CalendarPlus /> {test.active ? "Book test" : "Unavailable"}
              </Button>
            </Card>
          ))}
        </div>
      )}

      {/* Slot picker */}
      <Dialog
        open={testTarget !== null}
        onOpenChange={(open) => {
          if (!open) {
            setTestTarget(null);
            setSlotTarget(null);
          }
        }}
      >
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Book {testTarget?.name}</DialogTitle>
            <DialogDescription>
              {testTarget
                ? `${formatCurrency(testTarget.price)}${testTarget.durationMinutes ? ` · ~${testTarget.durationMinutes} min` : ""} — choose a collection slot.`
                : undefined}
            </DialogDescription>
          </DialogHeader>

          <div className="mt-scroll max-h-72 space-y-4 overflow-y-auto pr-1">
            {slots.isLoading && <Skeleton className="h-24 w-full" />}
            {slots.error && (
              <ErrorState
                message={slots.error instanceof Error ? slots.error.message : "Could not load slots."}
                onRetry={() => void slots.refetch()}
              />
            )}
            {!slots.isLoading && !slots.error && groupedSlots.length === 0 && (
              <EmptyState
                icon={CalendarPlus}
                title="No collection slots"
                description="This center hasn't published slots right now — check back soon."
                className="py-8"
              />
            )}
            {groupedSlots.map(({ day, slots: daySlots }) => (
              <div key={day}>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  {day}
                </p>
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                  {daySlots.map((slot) => {
                    const start = slotStart(slot);
                    const isSelected = slotTarget?.id === slot.id;
                    return (
                      <button
                        key={slot.id}
                        type="button"
                        onClick={() => setSlotTarget(slot)}
                        className={cn(
                          "rounded-xl border px-2 py-2 text-sm font-medium transition-all",
                          isSelected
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

          <div className="space-y-1.5">
            <Label htmlFor="booking-notes">Notes (optional)</Label>
            <Textarea
              id="booking-notes"
              rows={2}
              placeholder="Anything the lab should know…"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setTestTarget(null)}>
              Cancel
            </Button>
            <Button disabled={!slotTarget} loading={createBooking.isPending} onClick={() => void book()}>
              Confirm booking
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
