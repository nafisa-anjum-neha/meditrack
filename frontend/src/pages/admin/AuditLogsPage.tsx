import { useState } from "react";
import { FileClock, Search } from "lucide-react";
import { useAuditLogs } from "../../hooks/useAdmin";
import { PageHeader } from "../../components/layout/PageHeader";
import { Button } from "../../components/ui/button";
import { Card, CardContent } from "../../components/ui/card";
import { EmptyState } from "../../components/ui/empty-state";
import { ErrorState } from "../../components/ui/error-state";
import { Input } from "../../components/ui/input";
import { Pagination } from "../../components/ui/pagination";
import { TableSkeleton } from "../../components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../../components/ui/table";
import { formatDateTime } from "../../lib/format";

export function AuditLogsPage() {
  const [action, setAction] = useState("");
  const [entityType, setEntityType] = useState("");
  const [page, setPage] = useState(0);

  const logs = useAuditLogs({
    action: action.trim() || undefined,
    entityType: entityType.trim() || undefined,
    page,
    size: 25,
  });

  const content = logs.data?.content ?? [];
  const hasFilters = action.trim() !== "" || entityType.trim() !== "";

  return (
    <div className="space-y-6">
      <PageHeader
        title="Audit logs"
        description="Every sensitive action recorded on the platform, newest first."
        actions={
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            <div className="relative min-w-48 flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Filter by action…"
                value={action}
                onChange={(e) => {
                  setAction(e.target.value);
                  setPage(0);
                }}
                className="pl-9"
                aria-label="Filter by action"
              />
            </div>
            <div className="relative min-w-44 flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Filter by entity…"
                value={entityType}
                onChange={(e) => {
                  setEntityType(e.target.value);
                  setPage(0);
                }}
                className="pl-9"
                aria-label="Filter by entity type"
              />
            </div>
            {hasFilters && (
              <Button
                variant="ghost"
                onClick={() => {
                  setAction("");
                  setEntityType("");
                  setPage(0);
                }}
              >
                Clear
              </Button>
            )}
          </div>
        }
      />

      {logs.isLoading && <TableSkeleton rows={12} />}
      {logs.error && (
        <ErrorState message="Could not load audit logs." onRetry={() => void logs.refetch()} />
      )}
      {!logs.isLoading && !logs.error && content.length === 0 && (
        <EmptyState
          icon={FileClock}
          title={hasFilters ? "No matching entries" : "No audit entries yet"}
          description={
            hasFilters
              ? "Try different action or entity filters."
              : "Audited actions will show up here as the platform is used."
          }
        />
      )}

      {content.length > 0 && (
        <Card>
          <CardContent className="pt-6">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Time</TableHead>
                  <TableHead>Action</TableHead>
                  <TableHead>Actor</TableHead>
                  <TableHead>Entity</TableHead>
                  <TableHead>Details</TableHead>
                  <TableHead>IP</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {content.map((log) => (
                  <TableRow key={log.id}>
                    <TableCell className="whitespace-nowrap text-muted-foreground">
                      {formatDateTime(log.createdAt)}
                    </TableCell>
                    <TableCell>
                      <span className="rounded-md bg-muted px-2 py-1 font-mono text-xs font-medium">
                        {log.action}
                      </span>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {log.actorEmail ?? "—"}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {log.entityType ? (
                        <span>
                          {log.entityType}
                          {log.entityId ? (
                            <span className="block max-w-32 truncate font-mono text-xs opacity-70">
                              {log.entityId}
                            </span>
                          ) : null}
                        </span>
                      ) : (
                        "—"
                      )}
                    </TableCell>
                    <TableCell className="max-w-64">
                      <p className="truncate text-muted-foreground" title={log.details ?? ""}>
                        {log.details || "—"}
                      </p>
                    </TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">
                      {log.ipAddress ?? "—"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {logs.data && logs.data.totalPages > 1 && (
        <Pagination
          page={logs.data.page}
          totalPages={logs.data.totalPages}
          totalElements={logs.data.totalElements}
          onPageChange={setPage}
        />
      )}
    </div>
  );
}
