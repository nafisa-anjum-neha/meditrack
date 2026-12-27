import { useRef, useState } from "react";
import { Download, FileText, Plus, Trash2 } from "lucide-react";
import {
  useAddRecordVersion,
  useDeleteRecord,
  useDownloadRecord,
  useRecord,
  useRecordVersions,
} from "../../hooks/useRecords";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "../../components/ui/dialog";
import { Button } from "../../components/ui/button";
import { ConfirmDialog } from "../../components/ui/confirm-dialog";
import { EmptyState } from "../../components/ui/empty-state";
import { ErrorState } from "../../components/ui/error-state";
import { FormError } from "../../components/ui/form-field";
import { Skeleton } from "../../components/ui/skeleton";
import { StatusBadge } from "../../components/ui/status-badge";
import { formatBytes, formatDateTime, formatDate } from "../../lib/format";
import { errorMessage } from "../../lib/api";

interface RecordDetailDialogProps {
  recordId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDeleted?: () => void;
}

export function RecordDetailDialog({ recordId, open, onOpenChange, onDeleted }: RecordDetailDialogProps) {
  const record = useRecord(open ? recordId : null);
  const versions = useRecordVersions(open ? recordId : null);
  const download = useDownloadRecord();
  const addVersion = useAddRecordVersion();
  const removeRecord = useDeleteRecord();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState("");

  async function handleAddVersion(file: File): Promise<void> {
    if (!recordId) return;
    setError("");
    try {
      await addVersion.mutateAsync({ id: recordId, file });
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  async function handleDelete(): Promise<void> {
    if (!recordId) return;
    await removeRecord.mutateAsync(recordId);
    setConfirmDelete(false);
    onOpenChange(false);
    onDeleted?.();
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-xl">
          {record.isLoading && (
            <div className="space-y-3">
              <Skeleton className="h-6 w-48" />
              <Skeleton className="h-4 w-72" />
              <Skeleton className="h-32 w-full" />
            </div>
          )}

          {record.error && (
            <ErrorState
              message={record.error instanceof Error ? record.error.message : "Could not load record."}
              onRetry={() => void record.refetch()}
            />
          )}

          {record.data && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <FileText className="size-5 text-brand-600 dark:text-brand-400" />
                  {record.data.title}
                </DialogTitle>
                <DialogDescription>
                  {record.data.fileName} · {formatBytes(record.data.size)} ·{" "}
                  {record.data.contentType}
                </DialogDescription>
              </DialogHeader>

              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="rounded-xl bg-muted/60 px-3.5 py-2.5">
                  <p className="text-xs text-muted-foreground">Category</p>
                  <div className="mt-1">
                    <StatusBadge value={record.data.category} />
                  </div>
                </div>
                <div className="rounded-xl bg-muted/60 px-3.5 py-2.5">
                  <p className="text-xs text-muted-foreground">Date occurred</p>
                  <p className="mt-1 font-medium">{formatDate(record.data.dateOccurred ?? record.data.createdAt)}</p>
                </div>
                <div className="rounded-xl bg-muted/60 px-3.5 py-2.5">
                  <p className="text-xs text-muted-foreground">Uploaded by</p>
                  <p className="mt-1 font-medium">{record.data.uploadedByName}</p>
                </div>
                <div className="rounded-xl bg-muted/60 px-3.5 py-2.5">
                  <p className="text-xs text-muted-foreground">Current version</p>
                  <p className="mt-1 font-medium">v{record.data.version}</p>
                </div>
              </div>

              {record.data.description && (
                <p className="text-sm text-muted-foreground">{record.data.description}</p>
              )}

              <FormError message={error} />

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold">Version history</p>
                  <div className="flex gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".pdf,.png,.jpg,.jpeg,.webp"
                      className="hidden"
                      onChange={(e) => {
                        const picked = e.target.files?.[0];
                        if (picked) void handleAddVersion(picked);
                        e.target.value = "";
                      }}
                    />
                    <Button
                      variant="outline"
                      size="sm"
                      loading={addVersion.isPending}
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <Plus /> New version
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      loading={download.isPending}
                      onClick={() => download.mutate(record.data.id)}
                    >
                      <Download /> Download
                    </Button>
                    <Button
                      variant="destructive"
                      size="icon"
                      className="size-8"
                      onClick={() => setConfirmDelete(true)}
                      aria-label="Delete record"
                    >
                      <Trash2 />
                    </Button>
                  </div>
                </div>

                {versions.isLoading && <Skeleton className="h-20 w-full" />}
                {versions.data && versions.data.length === 0 && (
                  <EmptyState
                    icon={FileText}
                    title="No versions yet"
                    description="Upload a new file to start versioning."
                    className="py-8"
                  />
                )}
                {versions.data && versions.data.length > 0 && (
                  <ul className="divide-y divide-border rounded-xl border border-border">
                    {versions.data.map((version) => (
                      <li key={version.version} className="flex items-center justify-between px-3.5 py-2.5 text-sm">
                        <div>
                          <span className="font-medium">v{version.version}</span>
                          <span className="ml-2 text-muted-foreground">
                            {formatBytes(version.size)} · {version.uploadedBy}
                          </span>
                        </div>
                        <span className="text-xs text-muted-foreground">
                          {formatDateTime(version.createdAt)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title="Delete this record?"
        description="The record will be removed from your file. This cannot be undone."
        confirmLabel="Delete"
        destructive
        loading={removeRecord.isPending}
        onConfirm={() => void handleDelete()}
      />
    </>
  );
}
