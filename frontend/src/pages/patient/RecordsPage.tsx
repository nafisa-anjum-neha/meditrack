import { useEffect, useState } from "react";
import { Download, Eye, FolderOpen, Plus, Trash2 } from "lucide-react";
import { useDeleteRecord, useDownloadRecord, useRecords } from "../../hooks/useRecords";
import { PageHeader } from "../../components/layout/PageHeader";
import { Button, buttonVariants } from "../../components/ui/button";
import { ConfirmDialog } from "../../components/ui/confirm-dialog";
import { DataTable, type Column } from "../../components/ui/data-table";
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import { Pagination } from "../../components/ui/pagination";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../components/ui/select";
import { StatusBadge } from "../../components/ui/status-badge";
import { RecordUploadDialog } from "./RecordUploadDialog";
import { RecordDetailDialog } from "./RecordDetailDialog";
import { formatBytes, formatDate } from "../../lib/format";
import type { MedicalRecord, RecordCategory } from "../../types/api";

const ALL = "__all__";

const CATEGORIES: RecordCategory[] = [
  "LAB_REPORT",
  "PRESCRIPTION",
  "IMAGING",
  "DISCHARGE_SUMMARY",
  "VACCINATION",
  "OTHER",
];

export function RecordsPage() {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState(ALL);
  const [page, setPage] = useState(0);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MedicalRecord | null>(null);

  const records = useRecords({
    search: search || undefined,
    category: category === ALL ? undefined : (category as RecordCategory),
    page,
    size: 20,
  });
  const download = useDownloadRecord();
  const remove = useDeleteRecord();

  useEffect(() => setPage(0), [search, category]);

  const columns: Column<MedicalRecord>[] = [
    {
      key: "title",
      header: "Record",
      cell: (record) => (
        <div className="min-w-0">
          <p className="truncate font-medium">{record.title}</p>
          <p className="truncate text-xs text-muted-foreground">{record.fileName}</p>
        </div>
      ),
    },
    {
      key: "category",
      header: "Category",
      cell: (record) => <StatusBadge value={record.category} />,
    },
    {
      key: "date",
      header: "Date",
      cell: (record) => formatDate(record.dateOccurred ?? record.createdAt),
    },
    {
      key: "size",
      header: "Size",
      cell: (record) => formatBytes(record.size),
      className: "tabular-nums",
    },
    {
      key: "version",
      header: "Version",
      cell: (record) => <span className="tabular-nums">v{record.version}</span>,
    },
    {
      key: "actions",
      header: "",
      headerClassName: "text-right",
      className: "text-right",
      cell: (record) => (
        <div className="flex justify-end gap-1">
          <Button
            variant="ghost"
            size="icon"
            className="size-8"
            aria-label="View record"
            onClick={() => setDetailId(record.id)}
          >
            <Eye />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="size-8"
            aria-label="Download record"
            loading={download.isPending}
            onClick={() => download.mutate(record.id)}
          >
            <Download />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="size-8 text-red-600 hover:text-red-700 dark:text-red-400"
            aria-label="Delete record"
            onClick={() => setDeleteTarget(record)}
          >
            <Trash2 />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Medical records"
        description="Upload, version and share your documents with your care team."
        actions={
          <button type="button" className={buttonVariants({})} onClick={() => setUploadOpen(true)}>
            <Plus /> Upload record
          </button>
        }
      />

      <div className="grid gap-3 rounded-2xl border border-border bg-card p-4 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label htmlFor="record-search">Search</Label>
          <Input
            id="record-search"
            placeholder="Title or file name…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label>Category</Label>
          <Select value={category} onValueChange={setCategory}>
            <SelectTrigger aria-label="Category filter">
              <SelectValue placeholder="All categories" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All categories</SelectItem>
              {CATEGORIES.map((c) => (
                <SelectItem key={c} value={c}>
                  {c.replace("_", " ").toLowerCase()}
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

      <div className="space-y-4">
        <DataTable
          columns={columns}
          rows={records.data?.content ?? []}
          rowKey={(record) => record.id}
          loading={records.isLoading}
          error={records.error instanceof Error ? records.error.message : null}
          onRetry={() => void records.refetch()}
          onRowClick={(record) => setDetailId(record.id)}
          emptyIcon={FolderOpen}
          emptyTitle="No records found"
          emptyDescription={
            search || category !== ALL
              ? "Try adjusting your filters."
              : "Upload your first document to start your record."
          }
          emptyAction={
            <button type="button" className={buttonVariants({ variant: "outline", size: "sm" })} onClick={() => setUploadOpen(true)}>
              <Plus /> Upload record
            </button>
          }
        />
        <Pagination
          page={records.data?.page ?? 0}
          totalPages={records.data?.totalPages ?? 0}
          totalElements={records.data?.totalElements}
          onPageChange={setPage}
        />
      </div>

      <RecordUploadDialog open={uploadOpen} onOpenChange={setUploadOpen} />
      <RecordDetailDialog
        recordId={detailId}
        open={detailId !== null}
        onOpenChange={(open) => !open && setDetailId(null)}
        onDeleted={() => void records.refetch()}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Delete record?"
        description={
          deleteTarget ? `"${deleteTarget.title}" will be removed from your file.` : undefined
        }
        confirmLabel="Delete"
        destructive
        loading={remove.isPending}
        onConfirm={async () => {
          if (!deleteTarget) return;
          await remove.mutateAsync(deleteTarget.id);
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}
