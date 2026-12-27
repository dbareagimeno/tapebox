import { useRef, type TouchEvent } from 'react';

interface SwipeActions {
  onLeft?: () => void;
  onRight?: () => void;
  onDown?: () => void;
}

/** Enough to tell a swipe from a tap or a slightly crooked scroll. */
const SWIPE_PX = 60;
const SWIPE_DOWN_PX = 90;

function directionOf(dx: number, dy: number): keyof SwipeActions | null {
  if (Math.abs(dx) > Math.abs(dy)) {
    if (dx >= SWIPE_PX) return 'onRight';
    return dx <= -SWIPE_PX ? 'onLeft' : null;
  }
  return dy >= SWIPE_DOWN_PX ? 'onDown' : null;
}

/**
 * Touch handlers for swipes. The action runs in `touchend`, which counts as a
 * tap: the next song can start playing right away.
 */
export function useSwipe(actions: SwipeActions) {
  const start = useRef<{ x: number; y: number } | null>(null);
  return {
    onTouchStart: (e: TouchEvent) => {
      const touch = e.touches[0];
      start.current = touch ? { x: touch.clientX, y: touch.clientY } : null;
    },
    onTouchEnd: (e: TouchEvent) => {
      const touch = e.changedTouches[0];
      const from = start.current;
      start.current = null;
      if (!touch || !from) return;
      const direction = directionOf(touch.clientX - from.x, touch.clientY - from.y);
      if (direction) actions[direction]?.();
    },
  };
}
