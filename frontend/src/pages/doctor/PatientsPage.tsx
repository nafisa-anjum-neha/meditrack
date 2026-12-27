import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Search, Users } from "lucide-react";
import { useDoctorPatients } from "../../hooks/usePatients";
import { PageHeader } from "../../components/layout/PageHeader";
import { Badge } from "../../components/ui/badge";
import { Card } from "../../components/ui/card";
import { EmptyState } from "../../components/ui/empty-state";
import { ErrorState } from "../../components/ui/error-state";
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import { ListSkeleton } from "../../components/ui/skeleton";
import { formatDate } from "../../lib/format";

export function PatientsPage() {
  const [search, setSearch] = useState("");
  const { patients, loading, error, refetch } = useDoctorPatients();

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return patients;
    return patients.filter((patient) => patient.name.toLowerCase().includes(q));
  }, [patients, search]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Patients"
        description="People you've treated or who granted you record access."
      />

      <div className="rounded-2xl border border-border bg-card p-4">
        <div className="space-y-1.5 sm:max-w-sm">
          <Label htmlFor="patient-search">Search</Label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="patient-search"
              placeholder="Patient name…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
        </div>
      </div>

      {loading && <ListSkeleton count={6} />}
      {error && (
        <ErrorState
          message={error instanceof Error ? error.message : "Could not load patients."}
          onRetry={() => void refetch()}
        />
      )}
      {!loading && !error && visible.length === 0 && (
        <EmptyState
          icon={Users}
          title={search ? "No matching patients" : "No patients yet"}
          description={
            search
              ? "Try another name."
              : "Patients appear here once you have appointments together or they approve your access request."
          }
        />
      )}

      {visible.length > 0 && (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {visible.map((patient) => (
            <Link key={patient.id} to={`/app/patients/${patient.id}`}>
              <Card className="h-full p-5 transition-all hover:-translate-y-0.5 hover:shadow-lg hover:shadow-brand-500/5">
                <div className="flex items-start gap-3">
                  <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand-100 font-semibold text-brand-700 dark:bg-brand-900 dark:text-brand-200">
                    {patient.name
                      .split(" ")
                      .map((part) => part.charAt(0))
                      .slice(0, 2)
                      .join("")
                      .toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{patient.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {patient.appointmentCount > 0
                        ? `${patient.appointmentCount} appointment${patient.appointmentCount === 1 ? "" : "s"}`
                        : "Access granted"}
                      {patient.lastVisit ? ` · last seen ${formatDate(patient.lastVisit)}` : ""}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {patient.via.includes("appointment") && <Badge variant="info">Appointment</Badge>}
                      {patient.via.includes("access") && <Badge variant="success">Record access</Badge>}
                    </div>
                  </div>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
