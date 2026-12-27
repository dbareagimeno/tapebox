import { ListFilter, X } from 'lucide-react';

interface FilterInputProps {
  /** Names the field and is shown while it is empty. */
  label: string;
  value: string;
  onChange: (value: string) => void;
}

/** Narrows down a list that is already on screen. */
export function FilterInput({ label, value, onChange }: FilterInputProps) {
  return (
    <div className="relative flex min-w-48 flex-1 items-center md:max-w-xs">
      <ListFilter className="pointer-events-none absolute left-3 h-4 w-4 text-muted" />
      {/* 16px: iOS zooms the page in on smaller controls */}
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={label}
        placeholder={label}
        autoCapitalize="none"
        autoCorrect="off"
        className="w-full rounded-full bg-surface-hover py-1.5 pr-9 pl-9 text-base text-white placeholder:text-muted focus:ring-1 focus:ring-accent focus:outline-none md:text-sm"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="Borrar el filtro"
          className="absolute right-1.5 p-1.5 text-muted hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
