import { useState } from "react";
import { ShieldCheck, ShieldX, UserCheck } from "lucide-react";
import {
  useAccessRequests,
  useDecideAccessRequest,
  usePermissions,
  useRevokePermission,
} from "../../hooks/usePermissions";
import { useRecords } from "../../hooks/useRecords";
import { PageHeader } from "../../components/layout/PageHeader";
import { Badge } from "../../components/ui/badge";
import { Button } from "../../components/ui/button";
import { Card } from "../../components/ui/card";
import { ConfirmDialog } from "../../components/ui/confirm-dialog";
import { DataTable, type Column } from "../../components/ui/data-table";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../../components/ui/dialog";
import { FormField } from "../../components/ui/form-field";
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../components/ui/select";
import { StatusBadge } from "../../components/ui/status-badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../../components/ui/tabs";
import { formatDate, formatDateTime } from "../../lib/format";
import { cn } from "../../lib/utils";
import type { AccessRequest, AccessRequestStatus, Permission } from "../../types/api";

const ALL = "__all__";

export function PatientAccessRequestsPage() {
  const [statusFilter, setStatusFilter] = useState(ALL);
  const requests = useAccessRequests({
    status: statusFilter === ALL ? undefined : (statusFilter as AccessRequestStatus),
    size: 50,
  });
  const permissions = usePermissions();
  const decide = useDecideAccessRequest();
  const revoke = useRevokePermission();

  const [decisionTarget, setDecisionTarget] = useState<AccessRequest | null>(null);
  const [decision, setDecision] = useState<"APPROVED" | "REJECTED">("APPROVED");
  const [scope, setScope] = useState<"ALL" | "SPECIFIC">("ALL");
  const [expiresAt, setExpiresAt] = useState("");
  const [selectedRecords, setSelectedRecords] = useState<string[]>([]);
  const [revokeTarget, setRevokeTarget] = useState<Permission | null>(null);

  const records = useRecords({ size: 100 });

  const pending = requests.data?.content.filter((r) => r.status === "PENDING") ?? [];
  const decided = requests.data?.content.filter((r) => r.status !== "PENDING") ?? [];

  function resetDecisionState(): void {
    setDecision("APPROVED");
    setScope("ALL");
    setExpiresAt("");
    setSelectedRecords([]);
  }

  async function submitDecision(): Promise<void> {
    if (!decisionTarget) return;
    await decide.mutateAsync({
      id: decisionTarget.id,
      payload: {
        decision,
        ...(decision === "APPROVED"
          ? {
              ...(scope === "SPECIFIC" ? { recordIds: selectedRecords } : {}),
              ...(expiresAt ? { expiresAt: new Date(expiresAt).toISOString() } : {}),
            }
          : {}),
      },
    });
    setDecisionTarget(null);
    resetDecisionState();
  }

  const requestColumns: Column<AccessRequest>[] = [
    {
      key: "doctor",
      header: "Doctor",
      cell: (request) => (
        <div className="min-w-0">
          <p className="truncate font-medium">{request.doctorName}</p>
          <p className="truncate text-xs text-muted-foreground">
            {request.recordTitle ?? "Full record access requested"}
          </p>
        </div>
      ),
    },
    {
      key: "reason",
      header: "Reason",
      cell: (request) => <p className="line-clamp-2 max-w-xs text-muted-foreground">{request.reason}</p>,
    },
    {
      key: "created",
      header: "Requested",
      cell: (request) => formatDateTime(request.createdAt),
    },
    {
      key: "status",
      header: "Status",
      cell: (request) => <StatusBadge value={request.status} />,
    },
    {
      key: "actions",
      header: "",
      headerClassName: "text-right",
      className: "text-right",
      cell: (request) =>
        request.status === "PENDING" ? (
          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setDecisionTarget(request);
                resetDecisionState();
              }}
            >
              Review
            </Button>
          </div>
        ) : null,
    },
  ];

  const permissionColumns: Column<Permission>[] = [
    {
      key: "doctor",
      header: "Doctor",
      cell: (permission) => <span className="font-medium">{permission.doctorName}</span>,
    },
    {
      key: "scope",
      header: "Scope",
      cell: (permission) => (
        <Badge variant={permission.scope === "ALL" ? "default" : "info"}>{permission.scope}</Badge>
      ),
    },
    {
      key: "granted",
      header: "Granted",
      cell: (permission) => formatDate(permission.grantedAt),
    },
    {
      key: "expires",
      header: "Expires",
      cell: (permission) => (permission.expiresAt ? formatDate(permission.expiresAt) : "Never"),
    },
    {
      key: "status",
      header: "Status",
      cell: (permission) => (
        <Badge variant={permission.revokedAt ? "destructive" : "success"}>
          {permission.revokedAt ? "Revoked" : "Active"}
        </Badge>
      ),
    },
    {
      key: "actions",
      header: "",
      headerClassName: "text-right",
      className: "text-right",
      cell: (permission) =>
        !permission.revokedAt ? (
          <Button variant="destructive" size="sm" onClick={() => setRevokeTarget(permission)}>
            Revoke
          </Button>
        ) : null,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Access requests"
        description="Approve which doctors can see your records — and revoke anytime."
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="p-4">
          <p className="text-sm text-muted-foreground">Pending review</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">{pending.length}</p>
        </Card>
        <Card className="p-4">
          <p className="text-sm text-muted-foreground">Active permissions</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">
            {permissions.data?.filter((p) => !p.revokedAt).length ?? "—"}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-sm text-muted-foreground">Total requests</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">
            {requests.data?.totalElements ?? "—"}
          </p>
        </Card>
      </div>

      <Tabs defaultValue="incoming">
        <TabsList>
          <TabsTrigger value="incoming">Incoming ({pending.length})</TabsTrigger>
          <TabsTrigger value="history">History</TabsTrigger>
          <TabsTrigger value="permissions">Granted access</TabsTrigger>
        </TabsList>

        <TabsContent value="incoming" className="space-y-4">
          <DataTable
            columns={requestColumns}
            rows={pending}
            rowKey={(request) => request.id}
            loading={requests.isLoading}
            error={requests.error instanceof Error ? requests.error.message : null}
            onRetry={() => void requests.refetch()}
            emptyIcon={ShieldCheck}
            emptyTitle="No pending requests"
            emptyDescription="When a doctor asks for access to your records, you'll decide here."
          />
        </TabsContent>

        <TabsContent value="history" className="space-y-4">
          <div className="flex justify-end">
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-44" aria-label="Filter by status">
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
            columns={requestColumns}
            rows={decided}
            rowKey={(request) => request.id}
            loading={requests.isLoading}
            error={requests.error instanceof Error ? requests.error.message : null}
            onRetry={() => void requests.refetch()}
            emptyIcon={ShieldX}
            emptyTitle="No decided requests"
            emptyDescription="Processed requests will appear here."
          />
        </TabsContent>

        <TabsContent value="permissions" className="space-y-4">
          <DataTable
            columns={permissionColumns}
            rows={permissions.data ?? []}
            rowKey={(permission) => permission.id}
            loading={permissions.isLoading}
            error={permissions.error instanceof Error ? permissions.error.message : null}
            onRetry={() => void permissions.refetch()}
            emptyIcon={UserCheck}
            emptyTitle="No active permissions"
            emptyDescription="Doctors you approve will be listed here with their scope and expiry."
          />
        </TabsContent>
      </Tabs>

      {/* Decision dialog */}
      <Dialog
        open={decisionTarget !== null}
        onOpenChange={(open) => {
          if (!open) {
            setDecisionTarget(null);
            resetDecisionState();
          }
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Review access request</DialogTitle>
            <DialogDescription>
              {decisionTarget
                ? `${decisionTarget.doctorName} requested access — "${decisionTarget.reason}"`
                : undefined}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2">
              {(["APPROVED", "REJECTED"] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setDecision(option)}
                  className={cn(
                    "rounded-xl border px-4 py-3 text-sm font-medium transition-all",
                    decision === option
                      ? option === "APPROVED"
                        ? "border-brand-600 bg-brand-50 text-brand-700 dark:bg-brand-950/60 dark:text-brand-300"
                        : "border-red-500 bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300"
                      : "border-border bg-card hover:bg-muted",
                  )}
                >
                  {option === "APPROVED" ? "Approve" : "Reject"}
                </button>
              ))}
            </div>

            {decision === "APPROVED" && (
              <>
                <FormField label="Scope">
                  <div className="grid grid-cols-2 gap-2">
                    {(["ALL", "SPECIFIC"] as const).map((option) => (
                      <button
                        key={option}
                        type="button"
                        onClick={() => setScope(option)}
                        className={cn(
                          "rounded-xl border px-3 py-2.5 text-sm font-medium transition-all",
                          scope === option
                            ? "border-brand-600 bg-brand-50 text-brand-700 dark:bg-brand-950/60 dark:text-brand-300"
                            : "border-border bg-card hover:bg-muted",
                        )}
                      >
                        {option === "ALL" ? "All records" : "Specific records"}
                        <span className="block text-xs font-normal text-muted-foreground">
                          {option === "ALL"
                            ? "Everything in your file"
                            : "Only the ones you pick"}
                        </span>
                      </button>
                    ))}
                  </div>
                </FormField>

                {scope === "SPECIFIC" && (
                  <div className="space-y-2">
                    <Label>Choose records</Label>
                    <div className="mt-scroll max-h-44 space-y-1.5 overflow-y-auto rounded-xl border border-border p-2">
                      {(records.data?.content ?? []).map((record) => {
                        const checked = selectedRecords.includes(record.id);
                        return (
                          <label
                            key={record.id}
                            className={cn(
                              "flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition-colors",
                              checked ? "bg-brand-50 dark:bg-brand-950/60" : "hover:bg-muted",
                            )}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) =>
                                setSelectedRecords((current) =>
                                  e.target.checked
                                    ? [...current, record.id]
                                    : current.filter((id) => id !== record.id),
                                )
                              }
                              className="size-4 rounded border-input accent-brand-600"
                            />
                            <span className="truncate">{record.title}</span>
                          </label>
                        );
                      })}
                      {(records.data?.content ?? []).length === 0 && (
                        <p className="px-2 py-4 text-center text-sm text-muted-foreground">
                          No records to choose from yet.
                        </p>
                      )}
                    </div>
                  </div>
                )}

                <FormField htmlFor="expiry" label="Expiry (optional)" hint="Access automatically ends on this date.">
                  <Input
                    id="expiry"
                    type="date"
                    value={expiresAt}
                    onChange={(e) => setExpiresAt(e.target.value)}
                  />
                </FormField>
              </>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDecisionTarget(null)}>
              Cancel
            </Button>
            <Button
              variant={decision === "REJECTED" ? "destructive" : "default"}
              loading={decide.isPending}
              disabled={decision === "APPROVED" && scope === "SPECIFIC" && selectedRecords.length === 0}
              onClick={() => void submitDecision()}
            >
              {decision === "APPROVED" ? "Grant access" : "Reject request"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Revoke dialog */}
      <ConfirmDialog
        open={revokeTarget !== null}
        onOpenChange={(open) => !open && setRevokeTarget(null)}
        title="Revoke access?"
        description={
          revokeTarget
            ? `${revokeTarget.doctorName} will immediately lose access to your records${revokeTarget.scope === "SPECIFIC" ? " (specific records)" : ""}.`
            : undefined
        }
        confirmLabel="Revoke"
        destructive
        loading={revoke.isPending}
        onConfirm={async () => {
          if (!revokeTarget) return;
          await revoke.mutateAsync(revokeTarget.id);
          setRevokeTarget(null);
        }}
      />
    </div>
  );
}
