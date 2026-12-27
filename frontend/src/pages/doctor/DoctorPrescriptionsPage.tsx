import { useState } from "react";
import { Download, Eye, Pill, Plus, Search } from "lucide-react";
import {
  useDownloadPrescriptionPdf,
  usePrescriptions,
} from "../../hooks/usePrescriptions";
import { useDoctorPatients } from "../../hooks/usePatients";
import { PageHeader } from "../../components/layout/PageHeader";
import { Button, buttonVariants } from "../../components/ui/button";
import { Card } from "../../components/ui/card";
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
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import { CardGridSkeleton } from "../../components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../../components/ui/table";
import { formatDateTime } from "../../lib/format";
import { cn } from "../../lib/utils";
import type { Prescription } from "../../types/api";
import { PrescribeDialog } from "./PrescribeDialog";

export function DoctorPrescriptionsPage() {
  const prescriptions = usePrescriptions({ size: 50 });
  const downloadPdf = useDownloadPrescriptionPdf();
  const [selected, setSelected] = useState<Prescription | null>(null);

  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickedPatient, setPickedPatient] = useState<string | null>(null);
  const [pickerSearch, setPickerSearch] = useState("");
  const { patients } = useDoctorPatients();

  const filteredPatients = patients.filter((patient) =>
    patient.name.toLowerCase().includes(pickerSearch.trim().toLowerCase()),
  );
  const picked = patients.find((patient) => patient.id === pickedPatient);

  const content = prescriptions.data?.content ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Prescriptions"
        description="Prescriptions you've written, grouped by patient."
        actions={
          <button type="button" className={buttonVariants({})} onClick={() => setPickerOpen(true)}>
            <Plus /> New prescription
          </button>
        }
      />

      {prescriptions.isLoading && <CardGridSkeleton count={6} />}
      {prescriptions.error && (
        <ErrorState
          message={
            prescriptions.error instanceof Error
              ? prescriptions.error.message
              : "Could not load prescriptions."
          }
          onRetry={() => void prescriptions.refetch()}
        />
      )}
      {!prescriptions.isLoading && !prescriptions.error && content.length === 0 && (
        <EmptyState
          icon={Pill}
          title="No prescriptions yet"
          description="Write your first prescription from a patient's page or with the button above."
          action={
            <button
              type="button"
              className={buttonVariants({ variant: "outline", size: "sm" })}
              onClick={() => setPickerOpen(true)}
            >
              <Plus /> New prescription
            </button>
          }
        />
      )}

      {content.length > 0 && (
        <Card className="overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Patient</TableHead>
                <TableHead>Diagnosis</TableHead>
                <TableHead>Medicines</TableHead>
                <TableHead>Created</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {content.map((rx) => (
                <TableRow key={rx.id}>
                  <TableCell className="font-medium">{rx.patientName}</TableCell>
                  <TableCell>{rx.diagnosis}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {rx.items.length} · {rx.items[0]?.medicineName}
                    {rx.items.length > 1 ? "…" : ""}
                  </TableCell>
                  <TableCell className="text-muted-foreground">{formatDateTime(rx.createdAt)}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-8"
                        aria-label="View"
                        onClick={() => setSelected(rx)}
                      >
                        <Eye />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-8"
                        aria-label="Download PDF"
                        loading={downloadPdf.isPending}
                        onClick={() => downloadPdf.mutate(rx.id)}
                      >
                        <Download />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}

      {/* Patient picker */}
      <Dialog open={pickerOpen} onOpenChange={setPickerOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>New prescription</DialogTitle>
            <DialogDescription>Choose the patient you're prescribing for.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="picker-search">Search patients</Label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="picker-search"
                  placeholder="Patient name…"
                  value={pickerSearch}
                  onChange={(e) => setPickerSearch(e.target.value)}
                  className="pl-9"
                />
              </div>
            </div>
            <Select value={pickedPatient ?? undefined} onValueChange={setPickedPatient}>
              <SelectTrigger aria-label="Patient">
                <SelectValue placeholder="Select a patient" />
              </SelectTrigger>
              <SelectContent>
                {filteredPatients.map((patient) => (
                  <SelectItem key={patient.id} value={patient.id}>
                    {patient.name}
                  </SelectItem>
                ))}
                {filteredPatients.length === 0 && (
                  <p className="px-3 py-6 text-center text-sm text-muted-foreground">
                    No patients match.
                  </p>
                )}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPickerOpen(false)}>
              Cancel
            </Button>
            <Button disabled={!pickedPatient} onClick={() => setPickerOpen(false)}>
              Continue
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <PrescribeDialog
        open={pickedPatient !== null && !pickerOpen}
        onOpenChange={(open) => !open && setPickedPatient(null)}
        patientId={pickedPatient ?? ""}
        patientName={picked?.name ?? ""}
      />

      {/* Detail */}
      <Dialog open={selected !== null} onOpenChange={(open) => !open && setSelected(null)}>
        <DialogContent className="sm:max-w-2xl">
          {selected && (
            <>
              <DialogHeader>
                <DialogTitle>{selected.diagnosis}</DialogTitle>
                <DialogDescription>
                  {selected.patientName} · {selected.doctorName} · {formatDateTime(selected.createdAt)}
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
                        <TableCell className={cn("font-medium")}>
                          {item.medicineName}
                          {item.instructions && (
                            <p className="mt-0.5 text-xs font-normal text-muted-foreground">
                              {item.instructions}
                            </p>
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
                <Button loading={downloadPdf.isPending} onClick={() => downloadPdf.mutate(selected.id)}>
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
