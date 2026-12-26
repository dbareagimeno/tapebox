import { useCallback, useEffect, useRef, useState } from 'react';
import { getRemoteQueue, saveRemoteQueue } from '../api/playQueue';
import { resumePoint, type RemoteQueue } from '../domain/remoteQueue';
import { QueueSync } from '../player/QueueSync';
import { useAuth } from './AuthContext';
import { usePlayerEngine } from './PlayerContext';

/** Offers to continue what another device of the user was playing. */
export function useRemoteQueue() {
  const { session } = useAuth();
  const engine = usePlayerEngine();
  const [offer, setOffer] = useState<RemoteQueue | null>(null);
  const syncRef = useRef<QueueSync | null>(null);

  useEffect(() => {
    if (!session) return undefined;
    const sync = new QueueSync(
      engine,
      {
        load: () => getRemoteQueue(session),
        save: (queue) => saveRemoteQueue(session, queue),
      },
      setOffer,
    );
    syncRef.current = sync;
    const stop = sync.start();
    return () => {
      stop();
      setOffer(null);
    };
  }, [engine, session]);

  const accept = useCallback(() => {
    if (offer) engine.playQueue(offer.songs, offer.index, resumePoint(offer));
  }, [engine, offer]);

  const dismiss = useCallback(() => {
    if (offer) syncRef.current?.dismiss(offer);
  }, [offer]);

  return { offer, accept, dismiss };
}
