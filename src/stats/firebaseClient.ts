import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  query,
  setDoc,
  Timestamp,
  where,
  type QueryConstraint,
} from 'firebase/firestore';
import {
  analyticsFirestoreDatabaseId,
  firebaseWebConfig,
  GAME_STATS_COLLECTION,
  SESSIONS_COLLECTION,
  STATS_ADMIN_EMAILS,
} from '../analytics/config';
import { TRACKED_GAMES } from '../analytics/games';
import { markStatsRedirectPending } from './adminAccess';
import type { SessionRecord } from './aggregate';

const STATS_APP_NAME = 'point-catcher-stats';

let app: FirebaseApp | null = null;
function getApp(): FirebaseApp {
  if (!app) {
    app =
      getApps().find((a) => a.name === STATS_APP_NAME) ??
      initializeApp(firebaseWebConfig as Record<string, string>, STATS_APP_NAME);
  }
  return app;
}

function getStatsDb() {
  return analyticsFirestoreDatabaseId === '(default)'
    ? getFirestore(getApp())
    : getFirestore(getApp(), analyticsFirestoreDatabaseId);
}

export function watchUser(cb: (u: User | null) => void): () => void {
  return onAuthStateChanged(getAuth(getApp()), cb);
}

// Popup works in normal mobile/desktop browsers; fall back to a full-page
// redirect where popups are blocked or unsupported (in-app browsers, some PWAs).
const REDIRECT_FALLBACK_CODES = new Set([
  'auth/popup-blocked',
  'auth/operation-not-supported-in-this-environment',
  'auth/cancelled-popup-request',
]);

export async function signInWithGoogle(): Promise<void> {
  const auth = getAuth(getApp());
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  try {
    await signInWithPopup(auth, provider);
  } catch (e) {
    const code = (e as { code?: string }).code ?? '';
    if (REDIRECT_FALLBACK_CODES.has(code)) {
      markStatsRedirectPending();
      await signInWithRedirect(auth, provider);
      return;
    }
    throw e;
  }
}

/** Finish a redirect sign-in (no-op if there was none). Returns an error code or null. */
export async function completeRedirectSignIn(): Promise<string | null> {
  try {
    await getRedirectResult(getAuth(getApp()));
    return null;
  } catch (e) {
    return (e as { code?: string }).code ?? 'unknown';
  }
}

export function signOutUser(): Promise<void> {
  return signOut(getAuth(getApp()));
}

export async function fetchSessions(since: Date | null): Promise<SessionRecord[]> {
  const db = getStatsDb();
  const constraints: QueryConstraint[] = since
    ? [where('startedAt', '>=', Timestamp.fromDate(since))]
    : [];
  let snap;
  try {
    snap = await getDocs(query(collection(db, SESSIONS_COLLECTION), ...constraints));
  } catch (err) {
    if (!since) throw err;
    snap = await getDocs(collection(db, SESSIONS_COLLECTION));
  }
  return snap.docs.map((d) => {
    const v = d.data();
    return {
      gameId: String(v.gameId ?? ''),
      gameName: String(v.gameName ?? v.gameId ?? ''),
      startedAt: v.startedAt instanceof Timestamp ? v.startedAt.toDate() : new Date(0),
      durationSeconds: Number(v.durationSeconds ?? 0),
      // Older docs without the flag count as a visit.
      visit: v.visit !== false,
    };
  });
}


export async function fetchGameStats(): Promise<Record<string, number>> {
  const db = getStatsDb();
  const out: Record<string, number> = {};
  try {
    const snap = await getDocs(collection(db, GAME_STATS_COLLECTION));
    for (const d of snap.docs) {
      if (!(d.id in TRACKED_GAMES)) continue;
      const val = Number(d.data().visits ?? 0);
      if (Number.isFinite(val) && val > 0) out[d.id] = Math.floor(val);
    }
    return out;
  } catch {
    const ids = Object.keys(TRACKED_GAMES);
    const snaps = await Promise.all(
      ids.map((id) => getDoc(doc(db, GAME_STATS_COLLECTION, id)).catch(() => null))
    );
    snaps.forEach((s, idx) => {
      if (!s || !s.exists()) return;
      const val = Number(s.data()?.visits ?? 0);
      if (Number.isFinite(val) && val > 0) out[ids[idx]] = Math.floor(val);
    });
    return out;
  }
}

/**
 * If an authorized stats admin is already signed in on this device, read all
 * historical sessions via the authenticated SDK (used as a fallback if public
 * read on analytics_sessions has not been deployed yet).
 */
export async function fetchSessionsIfAdminSignedIn(): Promise<SessionRecord[] | null> {
  try {
    const auth = getAuth(getApp());
    await auth.authStateReady();
    const u = auth.currentUser;
    if (!u || !u.emailVerified || !u.email) return null;
    if (!STATS_ADMIN_EMAILS.includes(u.email.toLowerCase())) return null;
    const records = await fetchSessions(null);
    void syncPublicVisitCounts(records);
    return records;
  } catch {
    return null;
  }
}

/**
 * Admin-only: sync historical all-time visit & play-seconds totals from
 * analytics_sessions into public game_stats/{gameId} whenever analytics_sessions
 * has a higher count. Never lowers a stored total.
 */
export async function syncPublicVisitCounts(records: SessionRecord[]): Promise<void> {
  const db = getStatsDb();
  const visitTotals = new Map<string, number>();
  const secondTotals = new Map<string, number>();
  for (const r of records) {
    if (!(r.gameId in TRACKED_GAMES)) continue;
    if (r.visit) {
      visitTotals.set(r.gameId, (visitTotals.get(r.gameId) ?? 0) + 1);
    }
    const secs = Math.max(0, Math.floor(Number(r.durationSeconds) || 0));
    if (secs > 0) {
      secondTotals.set(r.gameId, (secondTotals.get(r.gameId) ?? 0) + secs);
    }
  }
  if (visitTotals.size === 0 && secondTotals.size === 0) return;

  const existingVisits = new Map<string, number>();
  const existingSeconds = new Map<string, number>();
  try {
    const snap = await getDocs(collection(db, GAME_STATS_COLLECTION));
    for (const d of snap.docs) {
      const data = d.data();
      const v = Number(data.visits ?? 0);
      if (Number.isFinite(v) && v >= 0) existingVisits.set(d.id, Math.floor(v));
      const s = Number(data.totalSeconds ?? 0);
      if (Number.isFinite(s) && s >= 0) existingSeconds.set(d.id, Math.floor(s));
    }
  } catch {
    return;
  }

  const allGameIds = new Set([...visitTotals.keys(), ...secondTotals.keys()]);
  const writes: Promise<void>[] = [];
  for (const gameId of allGameIds) {
    const curVisits = existingVisits.get(gameId) ?? 0;
    const nextVisits = Math.max(curVisits, visitTotals.get(gameId) ?? 0);
    const curSeconds = existingSeconds.get(gameId) ?? 0;
    const nextSeconds = Math.max(curSeconds, secondTotals.get(gameId) ?? 0);

    if (nextVisits > curVisits) {
      writes.push(
        setDoc(doc(db, GAME_STATS_COLLECTION, gameId), { visits: nextVisits }, { merge: true }).catch(
          () => undefined
        )
      );
    }
    if (nextSeconds > curSeconds) {
      writes.push(
        setDoc(
          doc(db, GAME_STATS_COLLECTION, gameId),
          { visits: nextVisits, totalSeconds: nextSeconds },
          { merge: true }
        ).catch(() => undefined)
      );
    }
  }
  if (writes.length > 0) {
    await Promise.all(writes);
  }
}
