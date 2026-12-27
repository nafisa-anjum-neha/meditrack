import { useState } from "react";
import { ClipboardList, MoreHorizontal, Upload } from "lucide-react";
import { useBookings, useUpdateBookingStatus, useUploadReport } from "../../hooks/useCenters";
import type { BookingStatusAction } from "../../hooks/useCenters";
import { PageHeader } from "../../components/layout/PageHeader";
import { Button } from "../../components/ui/button";
import { Card, CardContent } from "../../components/ui/card";
import { ConfirmDialog } from "../../components/ui/confirm-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../../components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../../components/ui/dropdown-menu";
import { EmptyState } from "../../components/ui/empty-state";
import { ErrorState } from "../../components/ui/error-state";
import { FileDropzone } from "../../components/ui/file-dropzone";
import { Textarea } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import { Pagination } from "../../components/ui/pagination";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../components/ui/select";
import { TableSkeleton } from "../../components/ui/skeleton";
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
import type { TestBooking, TestBookingStatus } from "../../types/api";

const ALL = "__all__";

/** Allowed center-side transitions (mirrors the backend's state machine). */
const NEXT_STATUS: Record<TestBookingStatus, BookingStatusAction[]> = {
  BOOKED: ["SAMPLE_COLLECTED", "REJECTED", "CANCELLED"],
  SAMPLE_COLLECTED: ["REPORT_READY", "REJECTED"],
  REPORT_READY: ["COMPLETED"],
  COMPLETED: [],
  CANCELLED: [],
  REJECTED: [],
};

const STATUS_LABEL: Record<TestBookingStatus, string> = {
  BOOKED: "Booked",
  SAMPLE_COLLECTED: "Sample collected",
  REPORT_READY: "Report ready",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
  REJECTED: "Rejected",
};

export function BookingsPage() {
  const [page, setPage] = useState(0);
  const [statusFilter, setStatusFilter] = useState<TestBookingStatus | "__all__">(ALL);

  const bookings = useBookings({
    page,
    size: 20,
    status: statusFilter === ALL ? undefined : statusFilter,
  });
  const updateStatus = useUpdateBookingStatus();
  const uploadReport = useUploadReport();

  const [transitionTarget, setTransitionTarget] = useState<TestBooking | null>(null);
  const [transitionTo, setTransitionTo] = useState<BookingStatusAction | null>(null);
  const [transitionNote, setTransitionNote] = useState("");

  const [reportTarget, setReportTarget] = useState<TestBooking | null>(null);
  const [reportFile, setReportFile] = useState<File | null>(null);
  const [reportError, setReportError] = useState("");

  const content = bookings.data?.content ?? [];

  function openTransition(booking: TestBooking, status: BookingStatusAction): void {
    setTransitionTarget(booking);
    setTransitionTo(status);
    setTransitionNote("");
  }

  async function confirmTransition(): Promise<void> {
    if (!transitionTarget || !transitionTo) return;
    await updateStatus.mutateAsync({
      id: transitionTarget.id,
      status: transitionTo,
      note: transitionNote.trim() || undefined,
    });
    setTransitionTarget(null);
    setTransitionTo(null);
  }

  function openReport(booking: TestBooking): void {
    setReportTarget(booking);
    setReportFile(null);
    setReportError("");
  }

  async function submitReport(): Promise<void> {
    setReportError("");
    if (!reportTarget || !reportFile) {
      setReportError("Choose a report file first.");
      return;
    }
    try {
      await uploadReport.mutateAsync({ id: reportTarget.id, file: reportFile });
      setReportTarget(null);
    } catch {
      setReportError("Upload failed. Check the file type (PDF/image) and try again.");
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Bookings"
        description="Track sample collection, upload reports and close out bookings."
        actions={
          <div className="flex items-center gap-2">
            <Select
              value={statusFilter}
              onValueChange={(value) => {
                setStatusFilter(value as TestBookingStatus | "__all__");
                setPage(0);
              }}
            >
              <SelectTrigger className="w-48" aria-label="Filter bookings">
                <SelectValue placeholder="All statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>All statuses</SelectItem>
                <SelectItem value="BOOKED">Booked</SelectItem>
                <SelectItem value="SAMPLE_COLLECTED">Sample collected</SelectItem>
                <SelectItem value="REPORT_READY">Report ready</SelectItem>
                <SelectItem value="COMPLETED">Completed</SelectItem>
                <SelectItem value="CANCELLED">Cancelled</SelectItem>
                <SelectItem value="REJECTED">Rejected</SelectItem>
              </SelectContent>
            </Select>
          </div>
        }
      />

      {bookings.isLoading && <TableSkeleton rows={8} />}
      {bookings.error && (
        <ErrorState message="Could not load bookings." onRetry={() => void bookings.refetch()} />
      )}
      {!bookings.isLoading && !bookings.error && content.length === 0 && (
        <EmptyState
          icon={ClipboardList}
          title="No bookings found"
          description={
            statusFilter
              ? "No bookings match this status filter."
              : "Once patients book your tests, their bookings show up here."
          }
        />
      )}

      {content.length > 0 && (
        <Card>
          <CardContent className="pt-6">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Patient</TableHead>
                  <TableHead>Test</TableHead>
                  <TableHead>Scheduled</TableHead>
                  <TableHead>Price</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Report</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {content.map((booking) => {
                  const nextStatuses = NEXT_STATUS[booking.status];
                  const canUpload =
                    booking.status === "SAMPLE_COLLECTED" || booking.status === "REPORT_READY";
                  return (
                    <TableRow key={booking.id}>
                      <TableCell className="font-medium">{booking.patientName}</TableCell>
                      <TableCell className="text-muted-foreground">{booking.testName}</TableCell>
                      <TableCell className="text-muted-foreground">
                        {formatDateTime(booking.scheduledStart)}
                      </TableCell>
                      <TableCell>{formatCurrency(booking.price)}</TableCell>
                      <TableCell>
                        <StatusBadge value={booking.status} />
                      </TableCell>
                      <TableCell>
                        {booking.reportAvailable ? (
                          <span className="inline-flex rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                            Uploaded
                          </span>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          {canUpload && (
                            <Button variant="outline" size="sm" onClick={() => openReport(booking)}>
                              <Upload /> Report
                            </Button>
                          )}
                          {nextStatuses.length > 0 && (
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon" aria-label="Booking actions">
                                  <MoreHorizontal />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuLabel>Move to</DropdownMenuLabel>
                                <DropdownMenuSeparator />
                                {nextStatuses.map((status) => (
                                  <DropdownMenuItem
                                    key={status}
                                    onSelect={() => openTransition(booking, status)}
                                  >
                                    {STATUS_LABEL[status]}
                                  </DropdownMenuItem>
                                ))}
                              </DropdownMenuContent>
                            </DropdownMenu>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {bookings.data && bookings.data.totalPages > 1 && (
        <Pagination
          page={bookings.data.page}
          totalPages={bookings.data.totalPages}
          totalElements={bookings.data.totalElements}
          onPageChange={setPage}
        />
      )}

      {/* status transition confirm (with optional note) */}
      <ConfirmDialog
        open={transitionTarget !== null && transitionTo !== null}
        onOpenChange={(open) => {
          if (!open) {
            setTransitionTarget(null);
            setTransitionTo(null);
          }
        }}
        title={
          transitionTo ? `Mark as ${STATUS_LABEL[transitionTo].toLowerCase()}?` : "Update booking"
        }
        description={
          transitionTarget
            ? `${transitionTarget.testName} for ${transitionTarget.patientName}.`
            : undefined
        }
        confirmLabel="Update"
        loading={updateStatus.isPending}
        onConfirm={confirmTransition}
      >
        <div className="space-y-2">
          <Label htmlFor="transition-note">Note (optional)</Label>
          <Textarea
            id="transition-note"
            placeholder="e.g. Sample received at the front desk"
            value={transitionNote}
            onChange={(e) => setTransitionNote(e.target.value)}
          />
        </div>
      </ConfirmDialog>

      {/* report upload */}
      <Dialog open={reportTarget !== null} onOpenChange={(open) => !open && setReportTarget(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Upload report</DialogTitle>
            <DialogDescription>
              {reportTarget
                ? `PDF or image for ${reportTarget.testName} — ${reportTarget.patientName} is notified on upload.`
                : undefined}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {reportError && (
              <p className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700 dark:border-red-950 dark:bg-red-950/40 dark:text-red-300">
                {reportError}
              </p>
            )}
            <FileDropzone file={reportFile} onFile={setReportFile} onClear={() => setReportFile(null)} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setReportTarget(null)}>
              Cancel
            </Button>
            <Button
              loading={uploadReport.isPending}
              disabled={!reportFile}
              onClick={() => void submitReport()}
              className={cn(!reportFile && "opacity-60")}
            >
              <Upload /> Upload report
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
