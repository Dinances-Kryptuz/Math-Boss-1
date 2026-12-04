import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CampaignState } from '../../game/campaign';
import { projectCampaign, type Projection } from '../../cloud/liveState';
import { toCloudError } from '../../cloud/errors';
import type { PlayerView, StateReply } from '../../cloud/multiplayerTypes';
import type { Classroom, SchoolCloud } from '../../cloud/types';
import { nextPollDelay } from '../../school/polling';

export interface Multiplayer {
  campaign: CampaignState | null;
  projection: Projection | null;
  me: PlayerView | null;
  /** Estimated server time (display only). */
  now: number;
  error: string;
  sync: () => Promise<void>;
  /** Feed an action's reply back in so the screen updates immediately (the next poll confirms it). */
  apply: (r: StateReply) => void;
}

const isHidden = () => typeof document !== 'undefined' && document.visibilityState === 'hidden';

/**
 * The shared battle, kept fresh by polling (Apps Script has no push channel). One request at a time; every few seconds while the
 * tab is visible, every minute while hidden, and exponentially slower after errors. The server answers most polls from its cache
 * without taking the write lock. Between polls the screen projects the last authoritative state forward for smooth display and
 * asks the server to settle only when the projection reaches an event that needs it (new week or new boss).
 */
export function useMultiplayer(cloud: SchoolCloud, classroom: Classroom): Multiplayer {
  const settingsKey = JSON.stringify(classroom.settings);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const ctx = useMemo(() => ({ timeZone: classroom.timezone, settings: classroom.settings }), [classroom.timezone, settingsKey]);
  const [campaign, setCampaign] = useState<CampaignState | null>(null);
  const [me, setMe] = useState<PlayerView | null>(null);
  const [error, setError] = useState('');
  const offset = useRef(0);
  const [now, setNow] = useState(() => Date.now());
  const campaignRef = useRef<CampaignState | null>(null);
  const lastSync = useRef(0);
  const inFlight = useRef<Promise<void> | null>(null);
  const failures = useRef(0);

  const takeCampaign = useCallback((c: CampaignState | null) => {
    if (!c) return;
    const cur = campaignRef.current;
    if (cur && cur.lastSettledAt > c.lastSettledAt) return; // never go backwards
    campaignRef.current = c;
    setCampaign(c);
  }, []);

  const apply = useCallback(
    (r: StateReply) => {
      offset.current = r.serverNow - Date.now();
      takeCampaign(r.campaign);
      if (r.me) setMe(r.me);
    },
    [takeCampaign],
  );

  const sync = useCallback((): Promise<void> => {
    if (inFlight.current) return inFlight.current;
    lastSync.current = Date.now();
    const p = (async () => {
      try {
        const r = await cloud.game.sync(classroom.id);
        if (r.ok) {
          failures.current = 0;
          setError('');
          apply(r);
        } else {
          failures.current += 1;
          setError(r.reason);
        }
      } catch (e) {
        failures.current += 1;
        setError(toCloudError(e).message);
      } finally {
        inFlight.current = null;
      }
    })();
    inFlight.current = p;
    return p;
  }, [cloud, classroom.id, apply]);

  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const loop = async () => {
      await sync();
      if (stopped) return;
      timer = setTimeout(loop, nextPollDelay({ hidden: isHidden(), failures: failures.current, random: Math.random() }));
    };
    void loop();
    const onVisible = () => {
      if (!isHidden() && Date.now() - lastSync.current > 3_000) {
        if (timer) clearTimeout(timer);
        failures.current = 0;
        void loop();
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    const tick = setInterval(() => setNow(Date.now() + offset.current), 1000);
    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
      clearInterval(tick);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [sync]);

  const projection = useMemo(() => (campaign ? projectCampaign(campaign, now, ctx) : null), [campaign, now, ctx]);

  useEffect(() => {
    if (projection?.needsServer && Date.now() - lastSync.current > 10_000) void sync();
  }, [projection, sync]);

  return { campaign, projection, me, now, error, sync, apply };
}
