import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';

interface MenuItemProps {
  icon: LucideIcon;
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
  danger?: boolean;
  /** Filled icon, for something that is already on. */
  active?: boolean;
}

export function MenuItem({
  icon: Icon,
  children,
  onClick,
  disabled = false,
  danger = false,
  active = false,
}: MenuItemProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`flex w-full items-center gap-3.5 rounded-xl px-2 py-3 text-left hover:bg-white/10 active:bg-white/15 disabled:opacity-40 ${
        danger ? 'text-red-400' : ''
      }`}
    >
      <Icon className={`h-5 w-5 shrink-0 ${active ? 'fill-accent text-accent' : 'opacity-85'}`} />
      <span className="text-[15px]">{children}</span>
    </button>
  );
}
