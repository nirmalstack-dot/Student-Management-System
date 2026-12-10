import { useState, useRef } from 'react';
import { Download, UploadCloud, FileText, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';

export function ExportButton({ onExport, formats = ['csv', 'excel', 'pdf'], loading = false }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative">
      <Button
        variant="outline"
        size="md"
        loading={loading}
        onClick={() => setOpen((p) => !p)}
      >
        <Download className="h-4 w-4" />
        Export
      </Button>
      {open && (
        <div
          onMouseLeave={() => setOpen(false)}
          className="absolute right-0 mt-2 w-40 glass-card-elevated rounded-xl p-1.5 z-30 shadow-xl"
        >
          {formats.map((fmt) => (
            <button
              key={fmt}
              type="button"
              onClick={() => {
                setOpen(false);
                onExport?.(fmt);
              }}
              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium uppercase text-slate-700 dark:text-slate-200 hover:bg-[#635BFF]/15 hover:text-[#635BFF] dark:hover:text-white transition-colors cursor-pointer"
            >
              <FileText className="h-3.5 w-3.5" />
              Export {fmt}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function FileUploader({
  accept = '.pdf,.png,.jpg,.jpeg,.doc,.docx',
  maxSizeMb = 10,
  file,
  onFileSelect,
  label = 'Upload Document',
}) {
  const inputRef = useRef(null);
  const [error, setError] = useState('');

  const handleFile = (selected) => {
    setError('');
    if (!selected) return;
    if (selected.size > maxSizeMb * 1024 * 1024) {
      setError(`File exceeds ${maxSizeMb} MB limit`);
      return;
    }
    onFileSelect?.(selected);
  };

  return (
    <div className="space-y-2">
      <div
        onClick={() => inputRef.current?.click()}
        className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 dark:border-white/15 bg-slate-50/50 dark:bg-white/[0.02] p-5 text-center cursor-pointer hover:border-[#635BFF]/60 transition-colors"
      >
        <UploadCloud className="h-7 w-7 text-[#8B5CF6] mb-2" />
        <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">{label}</p>
        <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
          Max {maxSizeMb}MB ({accept})
        </p>
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          className="hidden"
          onChange={(e) => handleFile(e.target.files?.[0])}
        />
      </div>
      {file && (
        <div className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-white/10 px-3 py-2 text-xs">
          <span className="truncate font-medium text-slate-700 dark:text-slate-200">
            {file.name}
          </span>
          <button
            type="button"
            onClick={() => onFileSelect?.(null)}
            className="text-slate-400 hover:text-rose-400"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
      {error && <p className="text-xs text-rose-400">{error}</p>}
    </div>
  );
}
