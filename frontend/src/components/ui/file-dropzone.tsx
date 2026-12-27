import { useRef, useState, type DragEvent } from "react";
import { FileText, Upload, X } from "lucide-react";
import { cn } from "../../lib/utils";
import { formatBytes } from "../../lib/format";

interface FileDropzoneProps {
  onFile: (file: File) => void;
  file: File | null;
  onClear: () => void;
  accept?: string;
  hint?: string;
  disabled?: boolean;
}

/** Drag-and-drop file picker with click-to-browse fallback. */
export function FileDropzone({
  onFile,
  file,
  onClear,
  accept = ".pdf,.png,.jpg,.jpeg,.webp",
  hint = "PDF, PNG, JPG, JPEG or WebP · max 25 MB",
  disabled = false,
}: FileDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  function accept_(candidate: File): void {
    setLocalError(null);
    if (candidate.size > 25 * 1024 * 1024) {
      setLocalError("File is larger than 25 MB.");
      return;
    }
    onFile(candidate);
  }

  function onDrop(event: DragEvent<HTMLDivElement>): void {
    event.preventDefault();
    setDragging(false);
    if (disabled) return;
    const dropped = event.dataTransfer.files?.[0];
    if (dropped) accept_(dropped);
  }

  if (file) {
    return (
      <div className="flex items-center gap-3 rounded-xl border border-border bg-muted/50 px-4 py-3">
        <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600 dark:bg-brand-950/60 dark:text-brand-300">
          <FileText className="size-4" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{file.name}</p>
          <p className="text-xs text-muted-foreground">{formatBytes(file.size)}</p>
        </div>
        <button
          type="button"
          onClick={onClear}
          className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          aria-label="Remove file"
        >
          <X className="size-4" />
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      <div
        role="button"
        tabIndex={0}
        onClick={() => !disabled && inputRef.current?.click()}
        onKeyDown={(e) => {
          if ((e.key === "Enter" || e.key === " ") && !disabled) inputRef.current?.click();
        }}
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={cn(
          "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-6 py-8 text-center transition-colors",
          dragging
            ? "border-brand-500 bg-brand-50 dark:bg-brand-950/40"
            : "border-border bg-muted/40 hover:border-brand-400 hover:bg-brand-50/50 dark:hover:bg-brand-950/30",
          disabled && "pointer-events-none opacity-60",
        )}
      >
        <div className="flex size-10 items-center justify-center rounded-xl bg-brand-100 text-brand-700 dark:bg-brand-900 dark:text-brand-200">
          <Upload className="size-5" />
        </div>
        <div>
          <p className="text-sm font-medium">Drop a file here, or click to browse</p>
          <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>
        </div>
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          className="hidden"
          disabled={disabled}
          onChange={(e) => {
            const picked = e.target.files?.[0];
            if (picked) accept_(picked);
            e.target.value = "";
          }}
        />
      </div>
      {localError && (
        <p className="text-xs font-medium text-red-600 dark:text-red-400" role="alert">
          {localError}
        </p>
      )}
    </div>
  );
}
