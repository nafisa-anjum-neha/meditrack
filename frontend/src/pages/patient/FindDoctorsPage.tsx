import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { MapPin, Search, Stethoscope, Wallet } from "lucide-react";
import { useDoctorList, useSpecializations } from "../../hooks/useDoctors";
import { PageHeader } from "../../components/layout/PageHeader";
import { Button } from "../../components/ui/button";
import { Card } from "../../components/ui/card";
import { EmptyState } from "../../components/ui/empty-state";
import { ErrorState } from "../../components/ui/error-state";
import { CardGridSkeleton } from "../../components/ui/skeleton";
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../components/ui/select";
import { Pagination } from "../../components/ui/pagination";
import { formatCurrency } from "../../lib/format";
import { BD_CITIES } from "../../lib/bd";
import { cn } from "../../lib/utils";

const ALL = "__all__";

function debounceValue(value: string, delay = 350): string {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

export function FindDoctorsPage() {
  const [search, setSearch] = useState("");
  const [specialization, setSpecialization] = useState(ALL);
  const [city, setCity] = useState("");
  const [page, setPage] = useState(0);
  const debouncedSearch = debounceValue(search);
  const debouncedCity = debounceValue(city);

  const specializations = useSpecializations();
  const doctors = useDoctorList({
    search: debouncedSearch || undefined,
    specialization: specialization === ALL ? undefined : specialization,
    city: debouncedCity || undefined,
    page,
    size: 12,
  });

  useEffect(() => setPage(0), [debouncedSearch, specialization, debouncedCity]);

  const content = doctors.data?.content ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Find doctors"
        description="Browse verified specialists and book an available slot."
      />

      {/* Filters */}
      <div className="grid gap-3 rounded-2xl border border-border bg-card p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-1.5">
          <Label htmlFor="doctor-search">Search</Label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="doctor-search"
              placeholder="Name or clinic…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label>Specialization</Label>
          <Select value={specialization} onValueChange={setSpecialization}>
            <SelectTrigger aria-label="Specialization">
              <SelectValue placeholder="All specializations" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All specializations</SelectItem>
              {(specializations.data ?? []).map((spec) => (
                <SelectItem key={spec} value={spec}>
                  {spec}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="doctor-city">City</Label>
          <Input
            id="doctor-city"
            placeholder="e.g. Dhaka"
            list="bd-cities"
            value={city}
            onChange={(e) => setCity(e.target.value)}
          />
          <datalist id="bd-cities">
            {BD_CITIES.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </div>
        <div className="flex items-end">
          <Button
            variant="outline"
            className="w-full"
            onClick={() => {
              setSearch("");
              setSpecialization(ALL);
              setCity("");
            }}
          >
            Reset filters
          </Button>
        </div>
      </div>

      {doctors.isLoading && <CardGridSkeleton count={6} />}
      {doctors.error && (
        <ErrorState
          message={doctors.error instanceof Error ? doctors.error.message : "Could not load doctors."}
          onRetry={() => void doctors.refetch()}
        />
      )}
      {!doctors.isLoading && !doctors.error && content.length === 0 && (
        <EmptyState
          icon={Stethoscope}
          title="No doctors match your filters"
          description="Try a different specialization, city or search term."
          action={
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setSearch("");
                setSpecialization(ALL);
                setCity("");
              }}
            >
              Clear filters
            </Button>
          }
        />
      )}

      {content.length > 0 && (
        <>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {content.map((doctor) => (
              <Card
                key={doctor.id}
                className={cn(
                  "group flex flex-col p-5 transition-all hover:-translate-y-0.5 hover:shadow-lg hover:shadow-brand-500/5",
                )}
              >
                <div className="flex items-start gap-3">
                  <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand-100 font-semibold text-brand-700 dark:bg-brand-900 dark:text-brand-200">
                    {doctor.firstName.charAt(0)}
                    {doctor.lastName.charAt(0)}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate font-semibold">
                      Dr. {doctor.firstName} {doctor.lastName}
                    </p>
                    <p className="truncate text-sm text-brand-600 dark:text-brand-400">
                      {doctor.specialization}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">{doctor.qualifications}</p>
                  </div>
                </div>
                <div className="mt-4 flex-1 space-y-1.5 text-sm text-muted-foreground">
                  <p className="flex items-center gap-2">
                    <Stethoscope className="size-3.5 shrink-0" />
                    {doctor.experienceYears} yrs experience
                    {doctor.clinicName ? ` · ${doctor.clinicName}` : ""}
                  </p>
                  <p className="flex items-center gap-2">
                    <MapPin className="size-3.5 shrink-0" />
                    {doctor.city || "Location not specified"}
                  </p>
                  <p className="flex items-center gap-2">
                    <Wallet className="size-3.5 shrink-0" />
                    {doctor.consultationFee !== undefined
                      ? `${formatCurrency(doctor.consultationFee)} consultation`
                      : "Fee not specified"}
                  </p>
                </div>
                <Link
                  to={`/app/doctors/${doctor.id}`}
                  className={cn(
                    "mt-4 inline-flex h-9 items-center justify-center rounded-xl bg-brand-600 px-4 text-sm font-medium text-white transition-colors hover:bg-brand-700",
                  )}
                >
                  View & book
                </Link>
              </Card>
            ))}
          </div>
          <Pagination
            page={doctors.data?.page ?? 0}
            totalPages={doctors.data?.totalPages ?? 0}
            totalElements={doctors.data?.totalElements}
            onPageChange={setPage}
          />
        </>
      )}
    </div>
  );
}
