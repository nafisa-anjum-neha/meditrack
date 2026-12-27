import { useState } from "react";
import { CheckCircle2, Search, ShieldCheck, XCircle } from "lucide-react";
import { useDecideVerification, useVerifications } from "../../hooks/useAdmin";
import { PageHeader } from "../../components/layout/PageHeader";
import { Avatar, AvatarFallback } from "../../components/ui/avatar";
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
import { Textarea } from "../../components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../components/ui/select";
import { Skeleton } from "../../components/ui/skeleton";
import { StatusBadge } from "../../components/ui/status-badge";
import { ROLE_LABEL } from "../../components/layout/nav";
import { formatDate } from "../../lib/format";
import type { VerificationItem, VerificationStatus } from "../../types/api";

const ALL = "__all__";

function initials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
}

export function VerificationsPage() {
  const [roleFilter, setRoleFilter] = useState<"DOCTOR" | "CENTER" | "__all__">(ALL);
  const [statusFilter, setStatusFilter] = useState<VerificationStatus | "__all__">("PENDING");

  const verifications = useVerifications({
    role: roleFilter === ALL ? undefined : roleFilter,
    status: statusFilter === ALL ? undefined : statusFilter,
  });
  const decide = useDecideVerification();

  const [rejectTarget, setRejectTarget] = useState<VerificationItem | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [rejectError, setRejectError] = useState("");

  const items = verifications.data ?? [];

  async function approve(item: VerificationItem): Promise<void> {
    await decide.mutateAsync({ userId: item.id, status: "APPROVED" });
  }

  async function confirmReject(): Promise<void> {
    setRejectError("");
    if (!rejectTarget) return;
    try {
      await decide.mutateAsync({
        userId: rejectTarget.id,
        status: "REJECTED",
        reason: rejectReason.trim() || undefined,
      });
      setRejectTarget(null);
      setRejectReason("");
    } catch {
      setRejectError("Could not reject this request. Try again.");
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Verifications"
        description="Review license submissions from doctors and diagnostic centers."
        actions={
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            <Select
              value={roleFilter}
              onValueChange={(value) => setRoleFilter(value as "DOCTOR" | "CENTER" | "__all__")}
            >
              <SelectTrigger className="w-36" aria-label="Filter by type">
                <SelectValue placeholder="All types" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>Doctors & centers</SelectItem>
                <SelectItem value="DOCTOR">Doctors</SelectItem>
                <SelectItem value="CENTER">Centers</SelectItem>
              </SelectContent>
            </Select>
            <Select
              value={statusFilter}
              onValueChange={(value) => setStatusFilter(value as VerificationStatus | "__all__")}
            >
              <SelectTrigger className="w-36" aria-label="Filter by status">
                <SelectValue placeholder="All statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="PENDING">Pending</SelectItem>
                <SelectItem value="APPROVED">Approved</SelectItem>
                <SelectItem value="REJECTED">Rejected</SelectItem>
                <SelectItem value={ALL}>All statuses</SelectItem>
              </SelectContent>
            </Select>
          </div>
        }
      />

      {verifications.isLoading && (
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-36" />
          <Skeleton className="h-36" />
          <Skeleton className="h-36" />
          <Skeleton className="h-36" />
        </div>
      )}
      {verifications.error && (
        <ErrorState
          message="Could not load verification requests."
          onRetry={() => void verifications.refetch()}
        />
      )}
      {!verifications.isLoading && !verifications.error && items.length === 0 && (
        <EmptyState
          icon={ShieldCheck}
          title="Nothing to review"
          description={
            statusFilter === "PENDING"
              ? "No pending verification requests — you're all caught up."
              : "No requests match this filter."
          }
        />
      )}

      {items.length > 0 && (
        <div className="grid gap-4 md:grid-cols-2">
          {items.map((item) => (
            <Card key={item.id}>
              <CardContent className="pt-6">
                <div className="flex items-start gap-4">
                  <Avatar className="size-11">
                    <AvatarFallback>{initials(item.fullName)}</AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate font-semibold">{item.fullName}</p>
                        <p className="truncate text-sm text-muted-foreground">{item.email}</p>
                      </div>
                      <StatusBadge value={item.verificationStatus} />
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                      <span>{ROLE_LABEL[item.role] ?? item.role}</span>
                      <span>Applied {formatDate(item.createdAt)}</span>
                      <span>{item.emailVerified ? "Email verified" : "Email unverified"}</span>
                    </div>
                    {item.verificationStatus === "PENDING" && (
                      <div className="mt-4 flex gap-2">
                        <Button
                          size="sm"
                          onClick={() => void approve(item)}
                          loading={decide.isPending}
                        >
                          <CheckCircle2 /> Approve
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setRejectTarget(item);
                            setRejectReason("");
                            setRejectError("");
                          }}
                        >
                          <XCircle /> Reject
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog
        open={rejectTarget !== null}
        onOpenChange={(open) => {
          if (!open) {
            setRejectTarget(null);
            setRejectReason("");
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Reject verification?</DialogTitle>
            <DialogDescription>
              {rejectTarget
                ? `${rejectTarget.fullName} will be notified and can re-apply after fixing the issue.`
                : undefined}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {rejectError && (
              <p className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700 dark:border-red-950 dark:bg-red-950/40 dark:text-red-300">
                {rejectError}
              </p>
            )}
            <FormField htmlFor="reject-reason" label="Reason">
              <Textarea
                id="reject-reason"
                placeholder="e.g. License document is unreadable"
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
              />
            </FormField>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejectTarget(null)}>
              Cancel
            </Button>
            <Button variant="destructive" loading={decide.isPending} onClick={() => void confirmReject()}>
              Reject request
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {items.length > 0 && (
        <p className="text-center text-sm text-muted-foreground">
          <Search className="mr-1.5 inline size-4 align-[-3px]" />
          {items.length} request{items.length === 1 ? "" : "s"} shown
        </p>
      )}
    </div>
  );
}
