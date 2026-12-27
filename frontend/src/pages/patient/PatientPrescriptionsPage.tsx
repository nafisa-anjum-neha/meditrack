import { useState } from "react";
import { Download, Pill, Stethoscope } from "lucide-react";
import { useDownloadPrescriptionPdf, usePrescriptions } from "../../hooks/usePrescriptions";
import { PageHeader } from "../../components/layout/PageHeader";
import { Button } from "../../components/ui/button";
import { Card } from "../../components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "../../components/ui/dialog";
import { EmptyState } from "../../components/ui/empty-state";
import { ErrorState } from "../../components/ui/error-state";
import { CardGridSkeleton } from "../../components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../../components/ui/table";
import { formatDateTime } from "../../lib/format";
import type { Prescription } from "../../types/api";

export function PatientPrescriptionsPage() {
  const prescriptions = usePrescriptions({ size: 50 });
  const downloadPdf = useDownloadPrescriptionPdf();
  const [selected, setSelected] = useState<Prescription | null>(null);

  const content = prescriptions.data?.content ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Prescriptions"
        description="Every prescription your doctors have written for you."
      />

      {prescriptions.isLoading && <CardGridSkeleton count={6} />}
      {prescriptions.error && (
        <ErrorState
          message={prescriptions.error instanceof Error ? prescriptions.error.message : "Could not load prescriptions."}
          onRetry={() => void prescriptions.refetch()}
        />
      )}
      {!prescriptions.isLoading && !prescriptions.error && content.length === 0 && (
        <EmptyState
          icon={Pill}
          title="No prescriptions yet"
          description="Prescriptions written by your doctors will appear here automatically."
        />
      )}

      {content.length > 0 && (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {content.map((rx) => (
            <Card key={rx.id} className="flex flex-col p-5 transition-all hover:-translate-y-0.5 hover:shadow-lg hover:shadow-brand-500/5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate font-semibold">{rx.diagnosis}</p>
                  <p className="mt-0.5 flex items-center gap-1.5 truncate text-sm text-muted-foreground">
                    <Stethoscope className="size-3.5 shrink-0" />
                    {rx.doctorName}
                  </p>
                </div>
                <span className="shrink-0 text-xs text-muted-foreground">
                  {formatDateTime(rx.createdAt)}
                </span>
              </div>
              <p className="mt-3 text-sm text-muted-foreground">
                {rx.items.length} medicine{rx.items.length === 1 ? "" : "s"} ·{" "}
                {rx.items[0]?.medicineName}
                {rx.items.length > 1 ? "…" : ""}
              </p>
              <div className="mt-4 flex gap-2">
                <Button variant="outline" size="sm" className="flex-1" onClick={() => setSelected(rx)}>
                  View details
                </Button>
                <Button
                  size="sm"
                  className="flex-1"
                  loading={downloadPdf.isPending}
                  onClick={() => downloadPdf.mutate(rx.id)}
                >
                  <Download /> PDF
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Detail drawer */}
      <Dialog open={selected !== null} onOpenChange={(open) => !open && setSelected(null)}>
        <DialogContent className="sm:max-w-2xl">
          {selected && (
            <>
              <DialogHeader>
                <DialogTitle>{selected.diagnosis}</DialogTitle>
                <DialogDescription>
                  {selected.doctorName} · {formatDateTime(selected.createdAt)} ·{" "}
                  {selected.patientName}
                </DialogDescription>
              </DialogHeader>

              <div className="overflow-hidden rounded-xl border border-border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Medicine</TableHead>
                      <TableHead>Dosage</TableHead>
                      <TableHead>Frequency</TableHead>
                      <TableHead>Duration</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {selected.items.map((item, index) => (
                      <TableRow key={`${item.medicineName}-${index}`}>
                        <TableCell>
                          <p className="font-medium">{item.medicineName}</p>
                          {item.instructions && (
                            <p className="mt-0.5 text-xs text-muted-foreground">{item.instructions}</p>
                          )}
                        </TableCell>
                        <TableCell>{item.dosage}</TableCell>
                        <TableCell>{item.frequency}</TableCell>
                        <TableCell>{item.duration}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {selected.notes && (
                <div className="rounded-xl bg-muted/60 px-4 py-3 text-sm">
                  <p className="font-medium">Notes</p>
                  <p className="mt-1 text-muted-foreground">{selected.notes}</p>
                </div>
              )}

              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setSelected(null)}>
                  Close
                </Button>
                <Button
                  loading={downloadPdf.isPending}
                  onClick={() => downloadPdf.mutate(selected.id)}
                >
                  <Download /> Download PDF
                </Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
