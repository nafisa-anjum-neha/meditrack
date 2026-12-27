import { useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import {
  ClipboardList,
  Download,
  FileText,
  History,
  KeyRound,
  Lock,
  Pill,
  StickyNote,
  UserRound,
} from "lucide-react";
import {
  useCreateNote,
  usePatient,
  usePatientNotes,
  usePatientTimeline,
} from "../../hooks/usePatients";
import { useSharedRecords, useDownloadRecord } from "../../hooks/useRecords";
import { useRequestAccess } from "../../hooks/usePermissions";
import { PageHeader } from "../../components/layout/PageHeader";
import { Button } from "../../components/ui/button";
import { Card, CardContent } from "../../components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../../components/ui/dialog";
import { EmptyState } from "../../components/ui/empty-state";
import { ErrorState } from "../../components/ui/error-state";
import { FormField } from "../../components/ui/form-field";
import { ListSkeleton, FormSkeleton } from "../../components/ui/skeleton";
import { StatusBadge } from "../../components/ui/status-badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../../components/ui/tabs";
import { Textarea } from "../../components/ui/input";
import { PrescribeDialog } from "./PrescribeDialog";
import { formatDate, formatDateTime, formatBytes } from "../../lib/format";
import { errorMessage } from "../../lib/api";

function InfoRow({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2.5 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right font-medium">{value || "—"}</span>
    </div>
  );
}

export function PatientDetailPage() {
  const { id } = useParams<{ id: string }>();
  const patient = usePatient(id);
  const notes = usePatientNotes(id);
  const timeline = usePatientTimeline(id);
  const sharedRecords = useSharedRecords();
  const download = useDownloadRecord();
  const createNote = useCreateNote(id);
  const requestAccess = useRequestAccess();

  const [noteText, setNoteText] = useState("");
  const [followUp, setFollowUp] = useState("");
  const [noteError, setNoteError] = useState("");
  const [prescribeOpen, setPrescribeOpen] = useState(false);
  const [requestOpen, setRequestOpen] = useState(false);
  const [requestReason, setRequestReason] = useState("");
  const [requestError, setRequestError] = useState("");

  const patientRecords = useMemo(
    () => (sharedRecords.data?.content ?? []).filter((record) => record.patientId === id),
    [sharedRecords.data, id],
  );

  async function submitNote(): Promise<void> {
    setNoteError("");
    if (noteText.trim().length < 3) {
      setNoteError("Write a short note first.");
      return;
    }
    try {
      await createNote.mutateAsync({
        note: noteText.trim(),
        followUpDate: followUp || undefined,
      });
      setNoteText("");
      setFollowUp("");
    } catch (error) {
      setNoteError(errorMessage(error));
    }
  }

  async function submitAccessRequest(): Promise<void> {
    if (!id) return;
    setRequestError("");
    try {
      await requestAccess.mutateAsync({
        patientId: id,
        reason: requestReason.trim() || "Access needed for treatment",
      });
      setRequestOpen(false);
      setRequestReason("");
    } catch (error) {
      setRequestError(errorMessage(error));
    }
  }

  if (patient.isLoading) {
    return (
      <div className="space-y-5">
        <SkeletonHeader />
        <FormSkeleton fields={5} />
      </div>
    );
  }

  if (patient.error || !patient.data) {
    return (
      <ErrorState
        title="Patient unavailable"
        message={
          patient.error instanceof Error
            ? patient.error.message
            : "You may need record access to view this patient."
        }
        onRetry={() => void patient.refetch()}
      />
    );
  }

  const p = patient.data;
  const displayName =
    p.firstName || p.lastName ? `${p.firstName ?? ""} ${p.lastName ?? ""}`.trim() : "Patient";

  return (
    <div className="space-y-6">
      <PageHeader
        back
        title={displayName}
        description={[
          p.dateOfBirth ? `Born ${formatDate(p.dateOfBirth)}` : null,
          p.gender ?? null,
          p.bloodGroup ? `Blood ${p.bloodGroup}` : null,
        ]
          .filter(Boolean)
          .join(" · ") || "Patient record"}
        actions={
          <Button onClick={() => setPrescribeOpen(true)}>
            <Pill /> Prescribe
          </Button>
        }
      />

      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">
            <UserRound className="size-4" /> Overview
          </TabsTrigger>
          <TabsTrigger value="timeline">
            <History className="size-4" /> Timeline
          </TabsTrigger>
          <TabsTrigger value="notes">
            <StickyNote className="size-4" /> Notes ({notes.data?.totalElements ?? 0})
          </TabsTrigger>
          <TabsTrigger value="records">
            <FileText className="size-4" /> Records
          </TabsTrigger>
        </TabsList>

        {/* Overview */}
        <TabsContent value="overview">
          <Card>
            <CardContent className="divide-y divide-border px-5 py-2">
              <InfoRow label="Email" value={p.email} />
              <InfoRow label="Phone" value={p.phone} />
              <InfoRow label="Address" value={p.address} />
              <InfoRow label="Allergies" value={p.allergies} />
              <InfoRow label="Medical history" value={p.medicalHistory} />
              <InfoRow label="Emergency contact" value={
                p.emergencyContactName
                  ? `${p.emergencyContactName}${p.emergencyContactPhone ? ` · ${p.emergencyContactPhone}` : ""}`
                  : null
              } />
            </CardContent>
          </Card>
        </TabsContent>

        {/* Timeline */}
        <TabsContent value="timeline" className="space-y-3">
          {timeline.isLoading && <ListSkeleton count={5} />}
          {timeline.error && (
            <ErrorState
              message={timeline.error instanceof Error ? timeline.error.message : "Could not load timeline."}
              onRetry={() => void timeline.refetch()}
            />
          )}
          {!timeline.isLoading && !timeline.error && (timeline.data?.content ?? []).length === 0 && (
            <EmptyState
              icon={History}
              title="No activity yet"
              description="Appointments, records and prescriptions will merge into this timeline."
            />
          )}
          {(timeline.data?.content ?? []).map((event, index) => (
            <Card key={event.id ?? `${event.createdAt}-${index}`} className="flex gap-3 p-4">
              <div className="mt-1 size-2.5 shrink-0 rounded-full bg-brand-500" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-3">
                  <p className="truncate text-sm font-medium">
                    {event.title ?? event.type ?? "Activity"}
                  </p>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {formatDateTime(event.createdAt)}
                  </span>
                </div>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  {event.description ?? event.detail ?? ""}
                </p>
              </div>
            </Card>
          ))}
        </TabsContent>

        {/* Notes */}
        <TabsContent value="notes" className="space-y-4">
          <Card>
            <CardContent className="space-y-3 p-5">
              <p className="text-sm font-semibold">Add a clinical note</p>
              <Textarea
                rows={3}
                placeholder="Observations, plan, advice…"
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
              />
              <div className="flex flex-wrap items-end gap-3">
                <FormField htmlFor="follow-up" label="Follow-up date (optional)" className="flex-1 min-w-44">
                  <input
                    id="follow-up"
                    type="date"
                    value={followUp}
                    onChange={(e) => setFollowUp(e.target.value)}
                    className="flex h-10 w-full rounded-xl border border-input bg-card px-3.5 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
                  />
                </FormField>
                <Button loading={createNote.isPending} onClick={() => void submitNote()}>
                  <StickyNote /> Save note
                </Button>
              </div>
              {noteError && (
                <p className="text-xs font-medium text-red-600 dark:text-red-400">{noteError}</p>
              )}
            </CardContent>
          </Card>

          {notes.isLoading && <ListSkeleton count={3} />}
          {notes.error && (
            <ErrorState
              message={notes.error instanceof Error ? notes.error.message : "Could not load notes."}
              onRetry={() => void notes.refetch()}
            />
          )}
          {!notes.isLoading && !notes.error && (notes.data?.content ?? []).length === 0 && (
            <EmptyState
              icon={StickyNote}
              title="No notes yet"
              description="Notes you save here notify the patient and appear in their timeline."
            />
          )}
          {(notes.data?.content ?? []).map((note) => (
            <Card key={note.id} className="p-4">
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-medium">{note.doctorName}</p>
                <span className="text-xs text-muted-foreground">{formatDateTime(note.createdAt)}</span>
              </div>
              <p className="mt-1.5 whitespace-pre-wrap text-sm text-muted-foreground">{note.note}</p>
              {note.followUpDate && (
                <p className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-brand-50 px-2 py-1 text-xs font-medium text-brand-700 dark:bg-brand-950/60 dark:text-brand-300">
                  <ClipboardList className="size-3.5" /> Follow-up {formatDate(note.followUpDate)}
                </p>
              )}
            </Card>
          ))}
        </TabsContent>

        {/* Records */}
        <TabsContent value="records" className="space-y-4">
          {sharedRecords.isLoading && <ListSkeleton count={4} />}
          {sharedRecords.error && (
            <ErrorState
              message={sharedRecords.error instanceof Error ? sharedRecords.error.message : "Could not load records."}
              onRetry={() => void sharedRecords.refetch()}
            />
          )}
          {!sharedRecords.isLoading && !sharedRecords.error && patientRecords.length === 0 && (
            <EmptyState
              icon={Lock}
              title="No records shared with you"
              description="Request access to this patient's file — they approve with a scope and expiry."
              action={
                <Button onClick={() => setRequestOpen(true)}>
                  <KeyRound /> Request access
                </Button>
              }
            />
          )}
          {patientRecords.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-sm text-muted-foreground">
                  {patientRecords.length} record{patientRecords.length === 1 ? "" : "s"} shared with you
                </p>
                <Button variant="outline" size="sm" onClick={() => setRequestOpen(true)}>
                  <KeyRound /> Request more
                </Button>
              </div>
              {patientRecords.map((record) => (
                <Card key={record.id} className="flex items-center gap-3 p-4">
                  <FileText className="size-5 shrink-0 text-brand-600 dark:text-brand-400" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{record.title}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {formatDate(record.dateOccurred ?? record.createdAt)} ·{" "}
                      {formatBytes(record.size)} · v{record.version}
                    </p>
                  </div>
                  <StatusBadge value={record.category} />
                  <Button
                    variant="outline"
                    size="sm"
                    loading={download.isPending}
                    onClick={() => download.mutate(record.id)}
                  >
                    <Download /> Open
                  </Button>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Prescribe */}
      <PrescribeDialog
        open={prescribeOpen}
        onOpenChange={setPrescribeOpen}
        patientId={id ?? ""}
        patientName={displayName}
      />

      {/* Request access */}
      <Dialog open={requestOpen} onOpenChange={setRequestOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Request record access</DialogTitle>
            <DialogDescription>
              {displayName} will be notified and can approve with a scope and expiry.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            {requestError && (
              <p className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700 dark:border-red-950 dark:bg-red-950/40 dark:text-red-300">
                {requestError}
              </p>
            )}
            <FormField htmlFor="access-reason" label="Reason" required>
              <Textarea
                id="access-reason"
                rows={3}
                placeholder="Why do you need access to these records?"
                value={requestReason}
                onChange={(e) => setRequestReason(e.target.value)}
              />
            </FormField>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRequestOpen(false)}>
              Cancel
            </Button>
            <Button
              loading={requestAccess.isPending}
              disabled={requestReason.trim().length < 3}
              onClick={() => void submitAccessRequest()}
            >
              Send request
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function SkeletonHeader() {
  return (
    <div className="space-y-3">
      <div className="h-8 w-56 animate-pulse rounded-xl bg-muted" />
      <div className="h-4 w-72 animate-pulse rounded-lg bg-muted" />
    </div>
  );
}
