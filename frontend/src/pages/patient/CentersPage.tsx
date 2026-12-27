import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Building2, MapPin, Search } from "lucide-react";
import { useCenters } from "../../hooks/useCenters";
import { PageHeader } from "../../components/layout/PageHeader";
import { Button, buttonVariants } from "../../components/ui/button";
import { Card } from "../../components/ui/card";
import { EmptyState } from "../../components/ui/empty-state";
import { ErrorState } from "../../components/ui/error-state";
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import { CardGridSkeleton } from "../../components/ui/skeleton";
import { Pagination } from "../../components/ui/pagination";
import { BD_CITIES } from "../../lib/bd";

function debounceValue(value: string, delay = 350): string {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

export function CentersPage() {
  const [search, setSearch] = useState("");
  const [city, setCity] = useState("");
  const [page, setPage] = useState(0);
  const debouncedSearch = debounceValue(search);
  const debouncedCity = debounceValue(city);

  const centers = useCenters({
    search: debouncedSearch || undefined,
    city: debouncedCity || undefined,
    page,
    size: 12,
  });

  useEffect(() => setPage(0), [debouncedSearch, debouncedCity]);

  const content = centers.data?.content ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Diagnostic centers"
        description="Browse approved labs and book tests with live collection slots."
      />

      <div className="grid gap-3 rounded-2xl border border-border bg-card p-4 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label htmlFor="center-search">Search</Label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="center-search"
              placeholder="Center name…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="center-city">City</Label>
          <Input
            id="center-city"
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
              setCity("");
            }}
          >
            Reset
          </Button>
        </div>
      </div>

      {centers.isLoading && <CardGridSkeleton count={6} />}
      {centers.error && (
        <ErrorState
          message={centers.error instanceof Error ? centers.error.message : "Could not load centers."}
          onRetry={() => void centers.refetch()}
        />
      )}
      {!centers.isLoading && !centers.error && content.length === 0 && (
        <EmptyState
          icon={Building2}
          title="No centers found"
          description="Try a different name or city."
        />
      )}

      {content.length > 0 && (
        <>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {content.map((center) => (
              <Card key={center.id} className="flex flex-col p-5 transition-all hover:-translate-y-0.5 hover:shadow-lg hover:shadow-brand-500/5">
                <div className="flex items-start gap-3">
                  <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand-100 font-semibold text-brand-700 dark:bg-brand-900 dark:text-brand-200">
                    {center.centerName.charAt(0)}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{center.centerName}</p>
                    <p className="flex items-center gap-1 truncate text-sm text-muted-foreground">
                      <MapPin className="size-3.5 shrink-0" />
                      {center.city || "Location not specified"}
                    </p>
                  </div>
                </div>
                <p className="mt-3 flex-1 line-clamp-3 text-sm text-muted-foreground">
                  {center.description || "No description provided."}
                </p>
                <Link
                  to={`/app/centers/${center.id}`}
                  className={buttonVariants({ className: "mt-4 w-full justify-center" })}
                >
                  View catalog
                </Link>
              </Card>
            ))}
          </div>
          <Pagination
            page={centers.data?.page ?? 0}
            totalPages={centers.data?.totalPages ?? 0}
            totalElements={centers.data?.totalElements}
            onPageChange={setPage}
          />
        </>
      )}
    </div>
  );
}
