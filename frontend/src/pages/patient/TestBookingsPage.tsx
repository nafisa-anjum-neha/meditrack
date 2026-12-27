import { useState } from "react";
import { FlaskConical } from "lucide-react";
import { useCancelTestBooking, useTestBookings } from "../../hooks/useCenters";
import { PageHeader } from "../../components/layout/PageHeader";
import { Button } from "../../components/ui/button";
import { ConfirmDialog } from "../../components/ui/confirm-dialog";
import { DataTable, type Column } from "../../components/ui/data-table";
import { StatusBadge } from "../../components/ui/status-badge";
import { formatCurrency, formatDateTime } from "../../lib/format";
import type { TestBooking } from "../../types/api";

export function TestBookingsPage() {
  const bookings = useTestBookings({ size: 50 });
  const cancel = useCancelTestBooking();
  const [target, setTarget] = useState<TestBooking | null>(null);

  const columns: Column<TestBooking>[] = [
    {
      key: "test",
      header: "Test",
      cell: (booking) => (
        <div className="min-w-0">
          <p className="truncate font-medium">{booking.testName}</p>
          <p className="truncate text-xs text-muted-foreground">{booking.centerName}</p>
        </div>
      ),
    },
    {
      key: "when",
      header: "Scheduled",
      cell: (booking) => formatDateTime(booking.scheduledStart),
    },
    {
      key: "price",
      header: "Price",
      cell: (booking) => <span className="tabular-nums">{formatCurrency(booking.price)}</span>,
    },
    {
      key: "status",
      header: "Status",
      cell: (booking) => <StatusBadge value={booking.status} />,
    },
    {
      key: "report",
      header: "Report",
      cell: (booking) =>
        booking.reportAvailable ? (
          <StatusBadge value="REPORT_READY" />
        ) : (
          <span className="text-xs text-muted-foreground">—</span>
        ),
    },
    {
      key: "actions",
      header: "",
      headerClassName: "text-right",
      className: "text-right",
      cell: (booking) =>
        booking.status === "BOOKED" ? (
          <Button variant="destructive" size="sm" onClick={() => setTarget(booking)}>
            Cancel
          </Button>
        ) : null,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Test bookings"
        description="Your lab appointments and report status."
      />

      <DataTable
        columns={columns}
        rows={bookings.data?.content ?? []}
        rowKey={(booking) => booking.id}
        loading={bookings.isLoading}
        error={bookings.error instanceof Error ? bookings.error.message : null}
        onRetry={() => void bookings.refetch()}
        emptyIcon={FlaskConical}
        emptyTitle="No test bookings"
        emptyDescription="Book a diagnostic test from a center's catalog to see it here."
      />

      <ConfirmDialog
        open={target !== null}
        onOpenChange={(open) => !open && setTarget(null)}
        title="Cancel this booking?"
        description={
          target
            ? `${target.testName} at ${target.centerName} on ${formatDateTime(target.scheduledStart)} will be cancelled and the slot freed.`
            : undefined
        }
        confirmLabel="Cancel booking"
        destructive
        loading={cancel.isPending}
        onConfirm={async () => {
          if (!target) return;
          await cancel.mutateAsync(target.id);
          setTarget(null);
        }}
      />
    </div>
  );
}
