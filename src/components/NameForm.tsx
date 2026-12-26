import { useState } from 'react';

interface NameFormProps {
  placeholder: string;
  onSubmit: (name: string) => Promise<void>;
}

/** One-line form to create something by name. */
export function NameForm({ placeholder, onSubmit }: NameFormProps) {
  const [name, setName] = useState('');
  const [isBusy, setIsBusy] = useState(false);

  const submit = async () => {
    const trimmed = name.trim();
    if (!trimmed || isBusy) return;
    setIsBusy(true);
    try {
      await onSubmit(trimmed);
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <form
      className="flex gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <input
        type="text"
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        // 16px: iOS zooms the page in on smaller inputs
        className="min-w-0 flex-1 rounded-xl bg-surface-active px-3.5 py-2.5 text-base text-white placeholder:text-muted focus:ring-1 focus:ring-accent focus:outline-none"
      />
      <button
        type="submit"
        disabled={!name.trim() || isBusy}
        className="rounded-xl bg-accent px-4 text-sm font-bold text-bg disabled:opacity-40"
      >
        Crear
      </button>
    </form>
  );
}
