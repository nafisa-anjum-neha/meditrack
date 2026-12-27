import { useEffect, useState } from "react";
import { AlertTriangle, Save, Settings } from "lucide-react";
import { useSystemSettings, useUpdateSystemSettings } from "../../hooks/useAdmin";
import { PageHeader } from "../../components/layout/PageHeader";
import { Button } from "../../components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../../components/ui/card";
import { ErrorState } from "../../components/ui/error-state";
import { FormField } from "../../components/ui/form-field";
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import { Skeleton } from "../../components/ui/skeleton";
import { Switch } from "../../components/ui/switch";
import { errorMessage } from "../../lib/api";

export function SettingsPage() {
  const settings = useSystemSettings();
  const update = useUpdateSystemSettings();

  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [registrationOpen, setRegistrationOpen] = useState(true);
  const [slotReminderHours, setSlotReminderHours] = useState("24");
  const [formError, setFormError] = useState("");
  const [initialized, setInitialized] = useState(false);

  useEffect(() => {
    if (settings.data && !initialized) {
      setMaintenanceMode(settings.data.maintenanceMode);
      setRegistrationOpen(settings.data.registrationOpen);
      setSlotReminderHours(String(settings.data.slotReminderHours));
      setInitialized(true);
    }
  }, [settings.data, initialized]);

  async function save(): Promise<void> {
    setFormError("");
    const hours = Number(slotReminderHours);
    if (Number.isNaN(hours) || hours < 1 || hours > 168) {
      setFormError("Slot reminder hours must be between 1 and 168.");
      return;
    }
    try {
      await update.mutateAsync({
        maintenanceMode,
        registrationOpen,
        slotReminderHours: hours,
      });
    } catch (error) {
      setFormError(errorMessage(error));
    }
  }

  if (settings.isLoading) {
    return (
      <div className="space-y-6">
        <PageHeader title="Settings" description="Loading platform settings…" />
        <Skeleton className="h-72 max-w-2xl" />
      </div>
    );
  }

  if (settings.error || !settings.data) {
    return (
      <div className="space-y-6">
        <PageHeader title="Settings" />
        <ErrorState
          message="Could not load platform settings."
          onRetry={() => void settings.refetch()}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        description="Global platform configuration — applies to every user."
      />

      <div className="max-w-2xl space-y-5">
        {maintenanceMode && (
          <div className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
            <p>
              Maintenance mode is <strong>on</strong> — normal users are blocked while you work on
              the platform.
            </p>
          </div>
        )}

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Settings /> General
            </CardTitle>
            <CardDescription>Registration and maintenance controls.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {formError && (
              <p className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700 dark:border-red-950 dark:bg-red-950/40 dark:text-red-300">
                {formError}
              </p>
            )}

            <div className="flex items-center justify-between rounded-xl border border-border px-4 py-3.5">
              <div className="pr-4">
                <Label htmlFor="registration-open">Open registration</Label>
                <p className="text-xs text-muted-foreground">
                  When off, only invited accounts can be created.
                </p>
              </div>
              <Switch
                id="registration-open"
                checked={registrationOpen}
                onCheckedChange={setRegistrationOpen}
              />
            </div>

            <div className="flex items-center justify-between rounded-xl border border-border px-4 py-3.5">
              <div className="pr-4">
                <Label htmlFor="maintenance-mode">Maintenance mode</Label>
                <p className="text-xs text-muted-foreground">
                  Blocks patients, doctors and centers from using the app.
                </p>
              </div>
              <Switch
                id="maintenance-mode"
                checked={maintenanceMode}
                onCheckedChange={setMaintenanceMode}
              />
            </div>

            <FormField
              htmlFor="slot-reminders"
              label="Slot reminder lead time (hours)"
              hint="How long before an appointment patients get a reminder."
            >
              <Input
                id="slot-reminders"
                type="number"
                min={1}
                max={168}
                value={slotReminderHours}
                onChange={(e) => setSlotReminderHours(e.target.value)}
                className="max-w-40"
              />
            </FormField>

            <div className="flex gap-2 pt-1">
              <Button
                loading={update.isPending}
                onClick={() => void save()}
              >
                <Save /> Save settings
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  setMaintenanceMode(settings.data?.maintenanceMode ?? false);
                  setRegistrationOpen(settings.data?.registrationOpen ?? true);
                  setSlotReminderHours(String(settings.data?.slotReminderHours ?? 24));
                  setFormError("");
                }}
                disabled={update.isPending}
              >
                Reset
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
