import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  fetchPublicStatsSnapshot,
  readCachedPublicStats,
  type PublicStatsSnapshot,
} from '../analytics/publicStats';
import {
  isMarioSubGameId,
  MAIN_TRACKED_GAMES,
  MARIO_SUB_TRACKED_GAMES,
} from '../analytics/games';
import { applyAllTimeVisitFloor, summarize, type Period } from './aggregate';

const PERIODS: { id: Period; label: string }[] = [
  { id: 'today', label: 'اليوم' },
  { id: '7d', label: 'آخر ٧ أيام' },
  { id: '30d', label: 'آخر ٣٠ يوم' },
  { id: 'all', label: 'الكل' },
];

const nf = new Intl.NumberFormat('ar-SA-u-nu-latn', { maximumFractionDigits: 1 });
const fmt = (n: number) => nf.format(n);

export interface PublicStatsModalProps {
  onClose: () => void;
}

export const PublicStatsModal: React.FC<PublicStatsModalProps> = ({ onClose }) => {
  const [period, setPeriod] = useState<Period>('all');
  const [snapshot, setSnapshot] = useState<PublicStatsSnapshot | null>(() => readCachedPublicStats());
  const [loading, setLoading] = useState<boolean>(!readCachedPublicStats());
  const [error, setError] = useState<string | null>(null);

  const loadStats = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const next = await fetchPublicStatsSnapshot();
      setSnapshot(next);
    } catch {
      setError('تعذّر تحميل الإحصائيات العامة الآن. حاول مرة أخرى.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStats();
  }, [loadStats]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  const { summary, marioSummary } = useMemo(() => {
    const allRecords = snapshot?.records ?? [];
    const mainRecords = allRecords.filter((r) => !isMarioSubGameId(r.gameId));
    const marioRecords = allRecords.filter((r) => isMarioSubGameId(r.gameId));

    const mainVisitFloors: Record<string, number> = {};
    const marioVisitFloors: Record<string, number> = {};
    for (const [id, count] of Object.entries(snapshot?.visitFloors ?? {})) {
      if (isMarioSubGameId(id)) marioVisitFloors[id] = count;
      else mainVisitFloors[id] = count;
    }

    const mainSecondsFloors: Record<string, number> = {};
    const marioSecondsFloors: Record<string, number> = {};
    for (const [id, secs] of Object.entries(snapshot?.secondsFloors ?? {})) {
      if (isMarioSubGameId(id)) marioSecondsFloors[id] = secs;
      else mainSecondsFloors[id] = secs;
    }

    const effectivePeriod: Period = snapshot && !snapshot.sessionsLoaded ? 'all' : period;
    const baseMain = summarize(mainRecords, effectivePeriod, new Date(), MAIN_TRACKED_GAMES);
    const baseMario = summarize(marioRecords, effectivePeriod, new Date(), MARIO_SUB_TRACKED_GAMES);

    return {
      summary:
        effectivePeriod === 'all'
          ? applyAllTimeVisitFloor(baseMain, mainVisitFloors, MAIN_TRACKED_GAMES, mainSecondsFloors)
          : baseMain,
      marioSummary:
        effectivePeriod === 'all'
          ? applyAllTimeVisitFloor(baseMario, marioVisitFloors, MARIO_SUB_TRACKED_GAMES, marioSecondsFloors)
          : baseMario,
    };
  }, [snapshot, period]);

  const maxSeconds = summary.rows[0]?.totalSeconds || 1;
  const maxMarioSeconds = marioSummary.rows[0]?.totalSeconds || 1;

  return (
    <div
      dir="rtl"
      lang="ar"
      role="dialog"
      aria-modal={true}
      aria-label="الإحصائيات العامة"
      className="fixed inset-0 z-[100] h-[100dvh] w-full overflow-y-auto overscroll-contain bg-[#0b1020] text-slate-100"
      style={{ fontFamily: "'Cairo', 'Tajawal', system-ui, sans-serif" }}
    >
      <div className="mx-auto w-full max-w-6xl px-3 pb-6 pt-3 sm:px-5">
        <header className="sticky top-0 z-10 -mx-3 mb-3 flex flex-wrap items-center justify-between gap-2 bg-[#0b1020]/95 px-3 py-2 backdrop-blur sm:-mx-5 sm:px-5">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex min-h-10 shrink-0 items-center gap-1 rounded-xl border border-white/15 bg-white/5 px-3 text-xs font-bold text-slate-100 transition hover:bg-white/10 sm:text-sm cursor-pointer"
            >
              <span aria-hidden>→</span> رجوع للعبة
            </button>
            <div className="min-w-0">
              <h1 className="text-xl font-extrabold sm:text-2xl">📊 الإحصائيات العامة</h1>
              <p className="truncate text-xs text-slate-400">
                زيارات ووقت اللعب الفعلي لجميع الألعاب والعوالم
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div role="tablist" aria-label="الفترة" className="flex rounded-2xl bg-white/5 p-1">
              {PERIODS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  role="tab"
                  aria-selected={period === p.id}
                  onClick={() => setPeriod(p.id)}
                  className={`min-h-10 whitespace-nowrap rounded-xl px-2.5 text-xs font-bold transition sm:px-3 sm:text-sm cursor-pointer ${
                    period === p.id ? 'bg-cyan-400 text-slate-900' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => void loadStats()}
              disabled={loading}
              className="min-h-10 rounded-xl border border-white/15 bg-white/5 px-3 text-xs font-bold text-slate-200 transition hover:bg-white/10 disabled:opacity-50 cursor-pointer"
            >
              {loading ? '…' : 'تحديث'}
            </button>
          </div>
        </header>

        {error && (
          <p className="mb-3 rounded-2xl bg-rose-500/15 p-3 text-sm text-rose-200">{error}</p>
        )}

        <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="col-span-2 rounded-3xl border border-amber-300/40 bg-gradient-to-l from-amber-400/25 to-fuchsia-500/20 p-4">
            <p className="text-xs font-bold text-amber-200">🏆 اللعبة الأعلى لعباً بالدقائق</p>
            {summary.topGame ? (
              <>
                <p className="mt-1 text-2xl font-extrabold leading-tight">{summary.topGame.gameName}</p>
                <p className="mt-1 text-sm text-slate-200">
                  {fmt(summary.topGame.totalMinutes)} دقيقة · {fmt(summary.topGame.visits)} زيارة
                </p>
              </>
            ) : (
              <p className="mt-1 text-lg font-bold text-slate-300">لا توجد بيانات بعد</p>
            )}
          </div>
          <div className="rounded-3xl border border-white/10 bg-white/5 p-4">
            <p className="text-xs font-bold text-slate-400">إجمالي الزيارات</p>
            <p className="mt-1 text-3xl font-extrabold text-cyan-300">{fmt(summary.totalVisits)}</p>
          </div>
          <div className="rounded-3xl border border-white/10 bg-white/5 p-4">
            <p className="text-xs font-bold text-slate-400">إجمالي الدقائق</p>
            <p className="mt-1 text-3xl font-extrabold text-lime-300">{fmt(summary.totalMinutes)}</p>
          </div>
        </section>

        {loading && <p className="mt-4 text-center text-sm text-slate-400">جارٍ تحميل البيانات…</p>}

        <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-2">
          <section className="min-w-0 rounded-3xl border border-white/10 bg-white/5 p-4">
            <h2 className="mb-3 text-base font-extrabold">الدقائق والزيارات لكل لعبة</h2>
            {summary.rows.length === 0 ? (
              <p className="text-sm text-slate-400">لا توجد جلسات في هذه الفترة.</p>
            ) : (
              <ul className="space-y-2">
                {summary.rows.map((r, i) => (
                  <li
                    key={r.gameId}
                    className="grid grid-cols-[7.5rem_1fr_auto] items-center gap-2 text-xs sm:grid-cols-[9rem_1fr_auto] sm:text-sm"
                  >
                    <span className="truncate font-bold" title={r.gameName}>
                      {r.gameName}
                    </span>
                    <span className="h-4 overflow-hidden rounded-full bg-white/10">
                      <span
                        className={`block h-full rounded-full ${
                          i === 0 && r.totalSeconds > 0 ? 'bg-amber-300' : 'bg-cyan-400'
                        }`}
                        style={{
                          width: `${
                            r.totalSeconds > 0 ? Math.max(2, (r.totalSeconds / maxSeconds) * 100) : 0
                          }%`,
                        }}
                      />
                    </span>
                    <span className="text-left tabular-nums whitespace-nowrap text-slate-300">
                      <span className="font-bold text-cyan-300">{fmt(r.visits)} زيارة</span>
                      <span className="mx-1 text-slate-500">·</span>
                      <span>{fmt(r.totalMinutes)} د</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="min-w-0 rounded-3xl border border-white/10 bg-white/5 p-4">
            <h2 className="mb-3 text-base font-extrabold">تفاصيل الألعاب</h2>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[20rem] text-right text-xs sm:text-sm">
                <thead className="text-slate-400">
                  <tr className="border-b border-white/10">
                    <th className="py-2 pe-2 font-bold">#</th>
                    <th className="py-2 pe-2 font-bold">اللعبة</th>
                    <th className="py-2 pe-2 font-bold">الزيارات</th>
                    <th className="py-2 pe-2 font-bold">الدقائق</th>
                    <th className="py-2 font-bold whitespace-nowrap">المتوسط</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.rows.map((r, i) => (
                    <tr
                      key={r.gameId}
                      className={`border-b border-white/5 ${i === 0 ? 'text-amber-200' : ''}`}
                    >
                      <td className="py-2 pe-2 tabular-nums text-slate-400">{i + 1}</td>
                      <td className="py-2 pe-2 font-bold">{r.gameName}</td>
                      <td className="py-2 pe-2 tabular-nums">{fmt(r.visits)}</td>
                      <td className="py-2 pe-2 tabular-nums">{fmt(r.totalMinutes)}</td>
                      <td className="py-2 tabular-nums">{fmt(r.avgMinutesPerVisit)} د</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        <section className="mt-4 rounded-3xl border border-amber-300/25 bg-white/[0.03] p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-extrabold text-amber-200 sm:text-lg">
                🍄 إحصائيات ألعاب حفلة ماريو ({marioSummary.rows.length} لعبة)
              </h2>
              <p className="text-xs text-slate-400">
                تفصيل كل لعبة داخل حفلة ماريو أونلاين (40 لعبة 2D + 15 لعبة 3D)
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
              <span className="rounded-xl border border-cyan-400/25 bg-cyan-400/10 px-3 py-1.5 text-cyan-200 tabular-nums">
                {fmt(marioSummary.totalVisits)} جولة
              </span>
              <span className="rounded-xl border border-lime-400/25 bg-lime-400/10 px-3 py-1.5 text-lime-200 tabular-nums">
                {fmt(marioSummary.totalMinutes)} دقيقة لعب
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            <div className="min-w-0 rounded-2xl border border-white/10 bg-white/5 p-3.5">
              <h3 className="mb-2.5 text-sm font-extrabold text-slate-100">
                الدقائق والزيارات لكل لعبة ماريو
              </h3>
              <ul className="space-y-2">
                {marioSummary.rows.map((r, i) => (
                  <li
                    key={r.gameId}
                    className="grid grid-cols-[8.5rem_1fr_auto] items-center gap-2 text-xs sm:grid-cols-[10.5rem_1fr_auto] sm:text-sm"
                  >
                    <span className="truncate font-bold" title={r.gameName}>
                      {r.gameName}
                    </span>
                    <span className="h-3.5 overflow-hidden rounded-full bg-white/10">
                      <span
                        className={`block h-full rounded-full ${
                          i === 0 && r.totalSeconds > 0 ? 'bg-amber-300' : 'bg-fuchsia-400'
                        }`}
                        style={{
                          width: `${
                            r.totalSeconds > 0
                              ? Math.max(2, (r.totalSeconds / maxMarioSeconds) * 100)
                              : 0
                          }%`,
                        }}
                      />
                    </span>
                    <span className="text-left tabular-nums whitespace-nowrap text-slate-300">
                      <span className="font-bold text-cyan-300">{fmt(r.visits)} جولة</span>
                      <span className="mx-1 text-slate-500">·</span>
                      <span>{fmt(r.totalMinutes)} د</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="min-w-0 rounded-2xl border border-white/10 bg-white/5 p-3.5">
              <h3 className="mb-2.5 text-sm font-extrabold text-slate-100">تفاصيل ألعاب ماريو</h3>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[20rem] text-right text-xs sm:text-sm">
                  <thead className="text-slate-400">
                    <tr className="border-b border-white/10">
                      <th className="py-2 pe-2 font-bold">#</th>
                      <th className="py-2 pe-2 font-bold">اللعبة</th>
                      <th className="py-2 pe-2 font-bold">الجولات</th>
                      <th className="py-2 pe-2 font-bold">الدقائق</th>
                      <th className="py-2 font-bold whitespace-nowrap">المتوسط</th>
                    </tr>
                  </thead>
                  <tbody>
                    {marioSummary.rows.map((r, i) => (
                      <tr
                        key={r.gameId}
                        className={`border-b border-white/5 ${
                          i === 0 && (r.totalSeconds > 0 || r.visits > 0) ? 'text-amber-200' : ''
                        }`}
                      >
                        <td className="py-2 pe-2 tabular-nums text-slate-400">{i + 1}</td>
                        <td className="py-2 pe-2 font-bold">{r.gameName}</td>
                        <td className="py-2 pe-2 tabular-nums">{fmt(r.visits)}</td>
                        <td className="py-2 pe-2 tabular-nums">{fmt(r.totalMinutes)}</td>
                        <td className="py-2 tabular-nums">{fmt(r.avgMinutesPerVisit)} د</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </section>

        <p className="mt-4 text-center text-[11px] text-slate-500">
          الوقت المحسوب هو وقت اللعب الفعلي فقط (لا يُحسب وقت الخلفية). لا تُحفظ أي بيانات شخصية عن اللاعبين.
        </p>
      </div>
    </div>
  );
};

export default PublicStatsModal;
