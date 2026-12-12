import {
  analyticsFirestoreDatabaseId,
  analyticsReady,
  firebaseWebConfig,
  GAME_STATS_COLLECTION,
  isAnalyticsConfigured,
  SESSIONS_COLLECTION,
} from './config';
import { TRACKED_GAMES } from './games';
import { mergeKnownPlaySeconds, readLocalPlaySeconds } from './visits';
import type { SessionRecord } from '../stats/aggregate';

export interface PublicStatsSnapshot {
  records: SessionRecord[];
  visitFloors: Record<string, number>;
  secondsFloors: Record<string, number>;
  sessionsLoaded: boolean;
}

type FirestoreField = {
  stringValue?: string;
  integerValue?: string;
  doubleValue?: number;
  booleanValue?: boolean;
  timestampValue?: string;
};

type FirestoreDoc = {
  name?: string;
  fields?: Record<string, FirestoreField>;
};

const MAX_SESSION_PAGES = 25;
const SESSION_PAGE_SIZE = 300;
const PUBLIC_STATS_CACHE_KEY = 'pc_public_stats_cache_v1';

function readInt(field: FirestoreField | undefined): number {
  if (!field) return 0;
  if (field.integerValue !== undefined) {
    const n = Number(field.integerValue);
    return Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0;
  }
  if (typeof field.doubleValue === 'number' && Number.isFinite(field.doubleValue) && field.doubleValue >= 0) {
    return Math.floor(field.doubleValue);
  }
  return 0;
}

function parseSessionDoc(doc: FirestoreDoc): SessionRecord | null {
  const f = doc.fields;
  if (!f) return null;
  const gameId = f.gameId?.stringValue ?? '';
  if (!gameId) return null;
  const gameName = f.gameName?.stringValue ?? gameId;
  const startedAtRaw = f.startedAt?.timestampValue;
  const startedAt = startedAtRaw ? new Date(startedAtRaw) : new Date(0);
  const durationSeconds = readInt(f.durationSeconds);
  const visit = f.visit?.booleanValue !== false;
  return {
    gameId,
    gameName,
    startedAt: Number.isNaN(startedAt.getTime()) ? new Date(0) : startedAt,
    durationSeconds,
    visit,
  };
}

async function fetchPublicGameStatsRest(): Promise<{
  visitFloors: Record<string, number>;
  secondsFloors: Record<string, number>;
}> {
  const visitFloors: Record<string, number> = {};
  const secondsFloors: Record<string, number> = {};
  const projectId = firebaseWebConfig.projectId;
  const apiKey = firebaseWebConfig.apiKey;
  if (!projectId || !apiKey) return { visitFloors, secondsFloors };

  const trackedIds = Object.keys(TRACKED_GAMES);
  const batchUrl =
    `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}` +
    `/databases/${encodeURIComponent(analyticsFirestoreDatabaseId)}/documents:batchGet?key=${encodeURIComponent(apiKey)}`;
  const batchBody = JSON.stringify({
    documents: trackedIds.map(
      (id) =>
        `projects/${projectId}/databases/${analyticsFirestoreDatabaseId}/documents/${GAME_STATS_COLLECTION}/${id}`
    ),
  });

  const applyDocs = (docs: FirestoreDoc[]) => {
    for (const doc of docs) {
      const id = doc.name?.split('/').pop();
      if (!id || !(id in TRACKED_GAMES)) continue;
      const visits = readInt(doc.fields?.visits);
      const seconds = readInt(doc.fields?.totalSeconds);
      if (visits > 0) visitFloors[id] = visits;
      if (seconds > 0) secondsFloors[id] = seconds;
    }
  };

  try {
    const res = await fetch(batchUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: batchBody,
      credentials: 'omit',
    });
    if (res.ok) {
      const json = (await res.json()) as Array<{ found?: FirestoreDoc }>;
      const docs = Array.isArray(json)
        ? json.map((e) => e.found).filter((d): d is FirestoreDoc => Boolean(d))
        : [];
      applyDocs(docs);
      return { visitFloors, secondsFloors };
    }
    const listUrl =
      `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}` +
      `/databases/${encodeURIComponent(analyticsFirestoreDatabaseId)}/documents/${GAME_STATS_COLLECTION}?pageSize=100&key=${encodeURIComponent(apiKey)}`;
    const fallbackRes = await fetch(listUrl, { credentials: 'omit' });
    if (fallbackRes.ok) {
      const fallbackJson = (await fallbackRes.json()) as { documents?: FirestoreDoc[] };
      applyDocs(fallbackJson.documents ?? []);
    }
  } catch {
    // ignore network errors
  }

  return { visitFloors, secondsFloors };
}

async function fetchPublicSessionsRest(): Promise<{ records: SessionRecord[]; ok: boolean }> {
  const projectId = firebaseWebConfig.projectId;
  const apiKey = firebaseWebConfig.apiKey;
  if (!projectId || !apiKey) return { records: [], ok: false };

  const records: SessionRecord[] = [];
  let pageToken: string | undefined;

  for (let page = 0; page < MAX_SESSION_PAGES; page++) {
    const url =
      `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}` +
      `/databases/${encodeURIComponent(analyticsFirestoreDatabaseId)}/documents/${SESSIONS_COLLECTION}` +
      `?pageSize=${SESSION_PAGE_SIZE}` +
      (pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : '') +
      `&key=${encodeURIComponent(apiKey)}`;

    const res = await fetch(url, { credentials: 'omit' });
    if (!res.ok) {
      return { records: [], ok: false };
    }
    const json = (await res.json()) as { documents?: FirestoreDoc[]; nextPageToken?: string };
    for (const doc of json.documents ?? []) {
      const parsed = parseSessionDoc(doc);
      if (parsed) records.push(parsed);
    }
    if (!json.nextPageToken) {
      return { records, ok: true };
    }
    pageToken = json.nextPageToken;
  }

  return { records, ok: true };
}

export function readCachedPublicStats(): PublicStatsSnapshot | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(PUBLIC_STATS_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as {
      records?: Array<{
        gameId: string;
        gameName: string;
        startedAt: string;
        durationSeconds: number;
        visit: boolean;
      }>;
      visitFloors?: Record<string, number>;
      secondsFloors?: Record<string, number>;
      sessionsLoaded?: boolean;
    };
    if (!parsed || !Array.isArray(parsed.records)) return null;
    return {
      records: parsed.records.map((r) => ({
        gameId: String(r.gameId ?? ''),
        gameName: String(r.gameName ?? ''),
        startedAt: new Date(r.startedAt),
        durationSeconds: Number(r.durationSeconds ?? 0),
        visit: r.visit !== false,
      })),
      visitFloors: parsed.visitFloors && typeof parsed.visitFloors === 'object' ? parsed.visitFloors : {},
      secondsFloors: parsed.secondsFloors && typeof parsed.secondsFloors === 'object' ? parsed.secondsFloors : {},
      sessionsLoaded: Boolean(parsed.sessionsLoaded),
    };
  } catch {
    return null;
  }
}

export function writeCachedPublicStats(snapshot: PublicStatsSnapshot): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(
      PUBLIC_STATS_CACHE_KEY,
      JSON.stringify({
        records: snapshot.records.map((r) => ({
          gameId: r.gameId,
          gameName: r.gameName,
          startedAt: r.startedAt.toISOString(),
          durationSeconds: r.durationSeconds,
          visit: r.visit,
        })),
        visitFloors: snapshot.visitFloors,
        secondsFloors: snapshot.secondsFloors,
        sessionsLoaded: snapshot.sessionsLoaded,
      })
    );
  } catch {
    // ignore storage quota errors
  }
}

/**
 * Fetch public statistics (historical sessions + aggregate game_stats) from
 * the dedicated `point-catcher-stats` Firebase project without requiring login.
 */
export async function fetchPublicStatsSnapshot(): Promise<PublicStatsSnapshot> {
  await analyticsReady;
  if (!isAnalyticsConfigured) {
    return { records: [], visitFloors: {}, secondsFloors: {}, sessionsLoaded: false };
  }

  const [gameStats, sessionsRes] = await Promise.all([
    fetchPublicGameStatsRest(),
    fetchPublicSessionsRest().catch(() => ({ records: [], ok: false })),
  ]);

  let records = sessionsRes.records;
  let sessionsLoaded = sessionsRes.ok;

  // If public read on analytics_sessions isn't deployed yet on point-catcher-stats,
  // reuse an already signed-in stats admin session on this device if available.
  if (!sessionsLoaded) {
    try {
      const { fetchSessionsIfAdminSignedIn } = await import('../stats/firebaseClient');
      const adminRecords = await fetchSessionsIfAdminSignedIn();
      if (adminRecords !== null) {
        records = adminRecords;
        sessionsLoaded = true;
      }
    } catch {
      // keep public game_stats fallback cleanly
    }
  }

  // Secondary fallback: reuse cached admin sessions in sessionStorage if present
  if (!sessionsLoaded && typeof window !== 'undefined') {
    try {
      const rawAdmin = window.sessionStorage.getItem('pc_stats_last_summary_v1');
      if (rawAdmin) {
        const parsed = JSON.parse(rawAdmin) as {
          records?: Array<{
            gameId: string;
            gameName: string;
            startedAt: string;
            durationSeconds: number;
            visit: boolean;
          }>;
        };
        if (parsed && Array.isArray(parsed.records) && parsed.records.length > 0) {
          records = parsed.records.map((r) => ({
            gameId: String(r.gameId ?? ''),
            gameName: String(r.gameName ?? ''),
            startedAt: new Date(r.startedAt),
            durationSeconds: Number(r.durationSeconds ?? 0),
            visit: r.visit !== false,
          }));
          sessionsLoaded = true;
        }
      }
    } catch {
      // ignore storage errors
    }
  }

  const secondsFloors: Record<string, number> = { ...gameStats.secondsFloors };
  if (!sessionsLoaded) {
    const localSecs = readLocalPlaySeconds();
    for (const [id, secs] of Object.entries(localSecs)) {
      if (secs > (secondsFloors[id] ?? 0)) {
        secondsFloors[id] = secs;
      }
    }
  }

  const mergedSecondsForCards: Record<string, number> = { ...secondsFloors };
  for (const rec of records) {
    if (!rec.gameId) continue;
    const secs = Math.max(0, Math.floor(rec.durationSeconds));
    if (secs > 0) {
      mergedSecondsForCards[rec.gameId] = (mergedSecondsForCards[rec.gameId] ?? 0) + secs;
    }
  }
  if (Object.keys(mergedSecondsForCards).length > 0) {
    mergeKnownPlaySeconds(mergedSecondsForCards);
  }

  const snapshot: PublicStatsSnapshot = {
    records,
    visitFloors: gameStats.visitFloors,
    secondsFloors,
    sessionsLoaded,
  };
  writeCachedPublicStats(snapshot);
  return snapshot;
}
