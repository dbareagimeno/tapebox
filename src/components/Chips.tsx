interface ChipsProps<T extends string> {
  options: { id: T; label: string }[];
  selected: T;
  onSelect: (id: T) => void;
}

/** A row of choices, one of them on. */
export function Chips<T extends string>({ options, selected, onSelect }: ChipsProps<T>) {
  return (
    <div className="no-scrollbar flex gap-2 overflow-x-auto pb-4">
      {options.map(({ id, label }) => (
        <button
          key={id}
          type="button"
          aria-pressed={selected === id}
          onClick={() => onSelect(id)}
          className={`shrink-0 rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
            selected === id
              ? 'bg-accent text-bg'
              : 'bg-surface-hover text-white hover:bg-surface-active'
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
