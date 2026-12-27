import { useState } from "react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useUploadRecord } from "../../hooks/useRecords";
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
import { FileDropzone } from "../../components/ui/file-dropzone";
import { FormError, FormField } from "../../components/ui/form-field";
import { Input, Textarea } from "../../components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../components/ui/select";
import type { RecordCategory } from "../../types/api";

const CATEGORIES: RecordCategory[] = [
  "LAB_REPORT",
  "PRESCRIPTION",
  "IMAGING",
  "DISCHARGE_SUMMARY",
  "VACCINATION",
  "OTHER",
];

const uploadSchema = z.object({
  title: z.string().min(1, "Title is required").max(160, "Too long"),
  category: z.enum(["LAB_REPORT", "PRESCRIPTION", "IMAGING", "DISCHARGE_SUMMARY", "VACCINATION", "OTHER"]),
  description: z.string().max(1000, "Too long").optional(),
  dateOccurred: z.string().optional(),
});

type UploadValues = z.infer<typeof uploadSchema>;

interface RecordUploadDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function RecordUploadDialog({ open, onOpenChange }: RecordUploadDialogProps) {
  const upload = useUploadRecord();
  const [file, setFile] = useState<File | null>(null);
  const [formError, setFormError] = useState("");

  const {
    register,
    handleSubmit,
    control,
    setError,
    reset,
    formState: { errors },
  } = useForm<UploadValues>({
    resolver: zodResolver(uploadSchema),
    defaultValues: { title: "", category: "LAB_REPORT", description: "", dateOccurred: "" },
  });

  async function onSubmit(values: UploadValues): Promise<void> {
    setFormError("");
    if (!file) {
      setFormError("Choose a file to upload.");
      return;
    }
    try {
      await upload.mutateAsync({
        file,
        title: values.title,
        category: values.category,
        description: values.description || undefined,
        dateOccurred: values.dateOccurred || undefined,
      });
      reset();
      setFile(null);
      onOpenChange(false);
    } catch (error) {
      const message = applyApiErrors<UploadValues>(error, setError);
      setFormError(message || errorMessage(error));
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          setFile(null);
          setFormError("");
        }
        onOpenChange(next);
      }}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Upload medical record</DialogTitle>
          <DialogDescription>
            PDF or image files up to 25 MB. Your file stays private until you share access.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <FormError message={formError} />

          <FileDropzone file={file} onFile={setFile} onClear={() => setFile(null)} />

          <FormField htmlFor="record-title" label="Title" error={errors.title?.message} required>
            <Input
              id="record-title"
              placeholder="e.g. Lipid panel — December"
              {...register("title")}
            />
          </FormField>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Category" error={errors.category?.message} required>
              <Controller
                control={control}
                name="category"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger aria-label="Category">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {CATEGORIES.map((category) => (
                        <SelectItem key={category} value={category}>
                          {category.replace("_", " ").toLowerCase()}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </FormField>
            <FormField htmlFor="record-date" label="Date occurred" error={errors.dateOccurred?.message}>
              <Input id="record-date" type="date" {...register("dateOccurred")} />
            </FormField>
          </div>

          <FormField
            htmlFor="record-description"
            label="Description"
            error={errors.description?.message}
          >
            <Textarea
              id="record-description"
              rows={2}
              placeholder="Optional context for your care team…"
              {...register("description")}
            />
          </FormField>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={upload.isPending}>
              Upload record
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
