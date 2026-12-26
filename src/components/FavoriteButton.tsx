import { Heart } from 'lucide-react';
import type { Starrable } from '../api/library';
import { useFavorites } from '../state/FavoritesContext';

interface FavoriteButtonProps {
  kind: Starrable;
  id: string;
  iconClass?: string;
  className?: string;
}

export function FavoriteButton({
  kind,
  id,
  iconClass = 'w-5 h-5',
  className = 'p-2',
}: FavoriteButtonProps) {
  const { isFavorite, toggleFavorite } = useFavorites();
  const active = isFavorite(kind, id);
  return (
    <button
      type="button"
      onClick={() => void toggleFavorite(kind, id)}
      aria-label={active ? 'Quitar de favoritos' : 'Añadir a favoritos'}
      aria-pressed={active}
      className={`shrink-0 text-muted transition hover:text-white active:scale-90 ${className}`}
    >
      <Heart className={`${iconClass} ${active ? 'fill-accent text-accent' : ''}`} />
    </button>
  );
}
