import { useState } from "react";
import { Search, ShieldCheck, UserX } from "lucide-react";
import { useAdminUsers, useSetUserStatus } from "../../hooks/useAdmin";
import { PageHeader } from "../../components/layout/PageHeader";
import { Button } from "../../components/ui/button";
import { Card, CardContent } from "../../components/ui/card";
import { ConfirmDialog } from "../../components/ui/confirm-dialog";
import { EmptyState } from "../../components/ui/empty-state";
import { ErrorState } from "../../components/ui/error-state";
import { Input } from "../../components/ui/input";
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
import { ROLE_LABEL } from "../../components/layout/nav";
import { formatDate } from "../../lib/format";
import type { AccountStatus, AdminUser, Role } from "../../types/api";

const ALL = "__all__";

export function UsersPage() {
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<Role | "__all__">(ALL);
  const [statusFilter, setStatusFilter] = useState<AccountStatus | "__all__">(ALL);
  const [page, setPage] = useState(0);
  const [target, setTarget] = useState<AdminUser | null>(null);
  const [nextStatus, setNextStatus] = useState<AccountStatus | null>(null);

  const users = useAdminUsers({
    search: search.trim() || undefined,
    role: roleFilter === ALL ? undefined : roleFilter,
    status: statusFilter === ALL ? undefined : statusFilter,
    page,
    size: 20,
  });
  const setStatus = useSetUserStatus();

  const content = users.data?.content ?? [];

  function askStatusChange(user: AdminUser): void {
    setTarget(user);
    setNextStatus(user.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE");
  }

  async function confirmStatusChange(): Promise<void> {
    if (!target || !nextStatus) return;
    await setStatus.mutateAsync({ id: target.id, status: nextStatus });
    setTarget(null);
    setNextStatus(null);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Users"
        description="Search, filter and manage every account on the platform."
        actions={
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            <div className="relative min-w-52 flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search name or email…"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(0);
                }}
                className="pl-9"
                aria-label="Search users"
              />
            </div>
            <Select
              value={roleFilter}
              onValueChange={(value) => {
                setRoleFilter(value as Role | "__all__");
                setPage(0);
              }}
            >
              <SelectTrigger className="w-36" aria-label="Filter by role">
                <SelectValue placeholder="All roles" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>All roles</SelectItem>
                <SelectItem value="PATIENT">Patients</SelectItem>
                <SelectItem value="DOCTOR">Doctors</SelectItem>
                <SelectItem value="CENTER">Centers</SelectItem>
                <SelectItem value="ADMIN">Admins</SelectItem>
              </SelectContent>
            </Select>
            <Select
              value={statusFilter}
              onValueChange={(value) => {
                setStatusFilter(value as AccountStatus | "__all__");
                setPage(0);
              }}
            >
              <SelectTrigger className="w-36" aria-label="Filter by status">
                <SelectValue placeholder="All statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>All statuses</SelectItem>
                <SelectItem value="ACTIVE">Active</SelectItem>
                <SelectItem value="SUSPENDED">Suspended</SelectItem>
              </SelectContent>
            </Select>
          </div>
        }
      />

      {users.isLoading && <TableSkeleton rows={10} />}
      {users.error && (
        <ErrorState message="Could not load users." onRetry={() => void users.refetch()} />
      )}
      {!users.isLoading && !users.error && content.length === 0 && (
        <EmptyState
          icon={Search}
          title="No users found"
          description="Try adjusting your search or filters."
        />
      )}

      {content.length > 0 && (
        <Card>
          <CardContent className="pt-6">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>User</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Verification</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Joined</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {content.map((user) => (
                  <TableRow key={user.id}>
                    <TableCell>
                      <p className="font-medium">{user.fullName}</p>
                      <p className="text-xs text-muted-foreground">{user.email}</p>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {ROLE_LABEL[user.role] ?? user.role}
                    </TableCell>
                    <TableCell>
                      <StatusBadge value={user.status} />
                    </TableCell>
                    <TableCell>
                      <StatusBadge value={user.verificationStatus ?? "PENDING"} />
                    </TableCell>
                    <TableCell>
                      {user.emailVerified ? (
                        <span className="text-xs text-emerald-600 dark:text-emerald-400">Verified</span>
                      ) : (
                        <span className="text-xs text-muted-foreground">Unverified</span>
                      )}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {formatDate(user.createdAt)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant={user.status === "ACTIVE" ? "outline" : "default"}
                        size="sm"
                        onClick={() => askStatusChange(user)}
                      >
                        {user.status === "ACTIVE" ? (
                          <>
                            <UserX /> Suspend
                          </>
                        ) : (
                          <>
                            <ShieldCheck /> Activate
                          </>
                        )}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {users.data && users.data.totalPages > 1 && (
        <Pagination
          page={users.data.page}
          totalPages={users.data.totalPages}
          totalElements={users.data.totalElements}
          onPageChange={setPage}
        />
      )}

      <ConfirmDialog
        open={target !== null && nextStatus !== null}
        onOpenChange={(open) => {
          if (!open) {
            setTarget(null);
            setNextStatus(null);
          }
        }}
        title={nextStatus === "SUSPENDED" ? "Suspend this account?" : "Activate this account?"}
        description={
          target
            ? nextStatus === "SUSPENDED"
              ? `${target.fullName} will be signed out everywhere and blocked from logging in.`
              : `${target.fullName} will be able to log in again.`
            : undefined
        }
        confirmLabel={nextStatus === "SUSPENDED" ? "Suspend" : "Activate"}
        destructive={nextStatus === "SUSPENDED"}
        loading={setStatus.isPending}
        onConfirm={confirmStatusChange}
      />
    </div>
  );
}
