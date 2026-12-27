import { useState } from "react";
import { KeyRound, Search, Send, ShieldCheck } from "lucide-react";
import { useAccessRequests, useRequestAccess } from "../../hooks/usePermissions";
import { useDoctorPatients } from "../../hooks/usePatients";
import { PageHeader } from "../../components/layout/PageHeader";
import { Badge } from "../../components/ui/badge";
import { Button, buttonVariants } from "../../components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../../components/ui/dialog";
import { DataTable, type Column } from "../../components/ui/data-table";
import { Textarea } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../components/ui/select";
import { StatusBadge } from "../../components/ui/status-badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../../components/ui/tabs";
import { formatDateTime } from "../../lib/format";
import { errorMessage } from "../../lib/api";
import type { AccessRequest, AccessRequestStatus } from "../../types/api";

const ALL = "__all__";

export function DoctorAccessRequestsPage() {
  const [statusFilter, setStatusFilter] = useState(ALL);
  const requests = useAccessRequests({
    status: statusFilter === ALL ? undefined : (statusFilter as AccessRequestStatus),
    size: 50,
  });
  const createRequest = useRequestAccess();
  const { patients } = useDoctorPatients();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [patientId, setPatientId] = useState<string | undefined>(undefined);
  const [reason, setReason] = useState("");
  const [formError, setFormError] = useState("");

  const content = requests.data?.content ?? [];
  const pendingCount = content.filter((r) => r.status === "PENDING").length;

  async function submit(): Promise<void> {
    setFormError("");
    if (!patientId) {
      setFormError("Choose a patient.");
      return;
    }
    if (reason.trim().length < 5) {
      setFormError("Give a short reason (at least 5 characters).");
      return;
    }
    try {
      await createRequest.mutateAsync({ patientId, reason: reason.trim() });
      setDialogOpen(false);
      setPatientId(undefined);
      setReason("");
    } catch (error) {
      setFormError(errorMessage(error));
    }
  }

  const columns: Column<AccessRequest>[] = [
    {
      key: "patient",
      header: "Patient",
      cell: (request) => <span className="font-medium">{request.patientName}</span>,
    },
    {
      key: "reason",
      header: "Reason",
      cell: (request) => <p className="line-clamp-2 max-w-sm text-muted-foreground">{request.reason}</p>,
    },
    {
      key: "requested",
      header: "Requested",
      cell: (request) => formatDateTime(request.createdAt),
    },
    {
      key: "decided",
      header: "Decided",
      cell: (request) =>
        request.decidedAt ? formatDateTime(request.decidedAt) : (
          <span className="text-xs text-muted-foreground">—</span>
        ),
    },
    {
      key: "status",
      header: "Status",
      cell: (request) => (
        <div className="flex items-center gap-2">
          <StatusBadge value={request.status} />
          {request.recordTitle && <Badge variant="outline">{request.recordTitle}</Badge>}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Access requests"
        description="Ask patients for record access and track their decisions."
        actions={
          <button type="button" className={buttonVariants({})} onClick={() => setDialogOpen(true)}>
            <Send /> New request
          </button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-border bg-card p-4">
          <p className="text-sm text-muted-foreground">Awaiting patient</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">{pendingCount}</p>
        </div>
        <div className="rounded-2xl border border-border bg-card p-4">
          <p className="text-sm text-muted-foreground">Approved</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">
            {content.filter((r) => r.status === "APPROVED").length}
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-card p-4">
          <p className="text-sm text-muted-foreground">Total sent</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">{requests.data?.totalElements ?? "—"}</p>
        </div>
      </div>

      <Tabs defaultValue="all">
        <TabsList>
          <TabsTrigger value="all">All requests</TabsTrigger>
          <TabsTrigger value="pending">Pending ({pendingCount})</TabsTrigger>
        </TabsList>

        <TabsContent value="all" className="space-y-4">
          <div className="flex justify-end">
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-44" aria-label="Filter status">
                <SelectValue placeholder="All statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>All statuses</SelectItem>
                {["APPROVED", "REJECTED", "EXPIRED", "REVOKED"].map((status) => (
                  <SelectItem key={status} value={status}>
                    {status.toLowerCase()}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <DataTable
            columns={columns}
            rows={content}
            rowKey={(request) => request.id}
            loading={requests.isLoading}
            error={requests.error instanceof Error ? requests.error.message : null}
            onRetry={() => void requests.refetch()}
            emptyIcon={ShieldCheck}
            emptyTitle="No requests sent"
            emptyDescription="Ask a patient for access to view their shared records."
            emptyAction={
              <button
                type="button"
                className={buttonVariants({ variant: "outline", size: "sm" })}
                onClick={() => setDialogOpen(true)}
              >
                <Send /> New request
              </button>
            }
          />
        </TabsContent>

        <TabsContent value="pending" className="space-y-4">
          <DataTable
            columns={columns}
            rows={content.filter((request) => request.status === "PENDING")}
            rowKey={(request) => request.id}
            loading={requests.isLoading}
            error={requests.error instanceof Error ? requests.error.message : null}
            onRetry={() => void requests.refetch()}
            emptyIcon={KeyRound}
            emptyTitle="Nothing pending"
            emptyDescription="Requests awaiting a patient decision will appear here."
          />
        </TabsContent>
      </Tabs>

      {/* New request dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Request record access</DialogTitle>
            <DialogDescription>
              The patient approves with a scope and expiry — you'll be notified.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            {formError && (
              <p className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700 dark:border-red-950 dark:bg-red-950/40 dark:text-red-300">
                {formError}
              </p>
            )}

            <div className="space-y-1.5">
              <Label>Patient</Label>
              <Select value={patientId} onValueChange={setPatientId}>
                <SelectTrigger aria-label="Patient">
                  <SelectValue placeholder="Select a patient" />
                </SelectTrigger>
                <SelectContent>
                  {patients.map((patient) => (
                    <SelectItem key={patient.id} value={patient.id}>
                      {patient.name}
                    </SelectItem>
                  ))}
                  {patients.length === 0 && (
                    <p className="px-3 py-6 text-center text-sm text-muted-foreground">
                      No patients available yet.
                    </p>
                  )}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                <Search className="inline size-3" /> Patients come from your appointments and prior
                grants.
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="request-reason">Reason</Label>
              <Textarea
                id="request-reason"
                rows={3}
                placeholder="e.g. Review lab history before tomorrow's consultation"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button loading={createRequest.isPending} onClick={() => void submit()}>
              <Send /> Send request
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
