import { useState } from "react";
import { useForm, useFieldArray, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Plus, Trash2 } from "lucide-react";
import { useCreatePrescription } from "../../hooks/usePrescriptions";
import { applyApiErrors } from "../../lib/auth";
import { errorMessage } from "../../lib/api";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../../components/ui/dialog";
import { Button } from "../../components/ui/button";
import { FormError, FormField } from "../../components/ui/form-field";
import { Input, Textarea } from "../../components/ui/input";

const itemSchema = z.object({
  medicineName: z.string().min(1, "Medicine is required"),
  dosage: z.string().min(1, "Dosage is required"),
  frequency: z.string().min(1, "Frequency is required"),
  duration: z.string().min(1, "Duration is required"),
  instructions: z.string().optional(),
});

const prescriptionFormSchema = z.object({
  diagnosis: z.string().min(3, "Diagnosis is required"),
  notes: z.string().optional(),
  items: z.array(itemSchema).min(1, "Add at least one medicine"),
});

type PrescriptionFormValues = z.infer<typeof prescriptionFormSchema>;

const resolver = zodResolver(
  prescriptionFormSchema,
) as unknown as import("react-hook-form").Resolver<PrescriptionFormValues>;

interface PrescribeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  patientId: string;
  patientName: string;
  appointmentId?: string;
}

export function PrescribeDialog({
  open,
  onOpenChange,
  patientId,
  patientName,
  appointmentId,
}: PrescribeDialogProps) {
  const create = useCreatePrescription();
  const [formError, setFormError] = useState("");

  const {
    register,
    handleSubmit,
    control,
    setError,
    reset,
    formState: { errors },
  } = useForm<PrescriptionFormValues>({
    resolver,
    defaultValues: {
      diagnosis: "",
      notes: "",
      items: [{ medicineName: "", dosage: "", frequency: "", duration: "", instructions: "" }],
    },
  });
  const { fields, append, remove } = useFieldArray({ control, name: "items" });

  async function onSubmit(values: PrescriptionFormValues): Promise<void> {
    setFormError("");
    try {
      await create.mutateAsync({
        patientId,
        diagnosis: values.diagnosis,
        notes: values.notes || undefined,
        appointmentId,
        items: values.items.map((item) => ({
          medicineName: item.medicineName,
          dosage: item.dosage,
          frequency: item.frequency,
          duration: item.duration,
          instructions: item.instructions || undefined,
        })),
      });
      reset();
      onOpenChange(false);
    } catch (error) {
      const message = applyApiErrors<PrescriptionFormValues>(error, setError);
      setFormError(message || errorMessage(error));
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setFormError("");
        onOpenChange(next);
      }}
    >
      <DialogContent className="max-h-[90vh] sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Prescribe for {patientName}</DialogTitle>
          <DialogDescription>
            {appointmentId
              ? "Linked to this appointment — the patient is notified on save."
              : "The patient is notified as soon as you save."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <FormError message={formError} />

          <FormField htmlFor="rx-diagnosis" label="Diagnosis" error={errors.diagnosis?.message} required>
            <Input id="rx-diagnosis" placeholder="e.g. Acute viral pharyngitis" {...register("diagnosis")} />
          </FormField>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium">Medicines</p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  append({ medicineName: "", dosage: "", frequency: "", duration: "", instructions: "" })
                }
              >
                <Plus /> Add medicine
              </Button>
            </div>

            {errors.items?.root && (
              <p className="text-xs font-medium text-red-600 dark:text-red-400">{errors.items.root.message}</p>
            )}

            {fields.map((field, index) => (
              <div key={field.id} className="relative space-y-3 rounded-xl border border-border bg-muted/30 p-4">
                {fields.length > 1 && (
                  <button
                    type="button"
                    onClick={() => remove(index)}
                    className="absolute right-3 top-3 rounded-lg p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-red-600"
                    aria-label="Remove medicine"
                  >
                    <Trash2 className="size-4" />
                  </button>
                )}
                <FormField
                  htmlFor={`rx-item-${index}`}
                  label="Medicine"
                  error={errors.items?.[index]?.medicineName?.message}
                  required
                >
                  <Input
                    id={`rx-item-${index}`}
                    placeholder="Amoxicillin"
                    {...register(`items.${index}.medicineName`)}
                  />
                </FormField>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  <FormField label="Dosage" error={errors.items?.[index]?.dosage?.message} required>
                    <Input placeholder="500 mg" {...register(`items.${index}.dosage`)} />
                  </FormField>
                  <FormField label="Frequency" error={errors.items?.[index]?.frequency?.message} required>
                    <Input placeholder="3× daily" {...register(`items.${index}.frequency`)} />
                  </FormField>
                  <FormField label="Duration" error={errors.items?.[index]?.duration?.message} required>
                    <Input placeholder="5 days" {...register(`items.${index}.duration`)} />
                  </FormField>
                </div>
                <FormField
                  label="Instructions"
                  error={errors.items?.[index]?.instructions?.message}
                  hint="e.g. After food"
                >
                  <Controller
                    control={control}
                    name={`items.${index}.instructions`}
                    render={({ field }) => (
                      <Input
                        placeholder="After food"
                        value={field.value ?? ""}
                        onChange={field.onChange}
                        onBlur={field.onBlur}
                        ref={field.ref}
                      />
                    )}
                  />
                </FormField>
              </div>
            ))}
          </div>

          <FormField htmlFor="rx-notes" label="Notes" error={errors.notes?.message}>
            <Textarea id="rx-notes" rows={3} placeholder="Advice, warnings, next review…" {...register("notes")} />
          </FormField>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={create.isPending}>
              Create prescription
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
