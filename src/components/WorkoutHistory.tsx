import React, { useState } from 'react';
import { ChevronDown, Copy, Footprints, Trash2 } from 'lucide-react';
import { WorkoutDay } from '../types';
import { HistoryEntry, setRows } from '../lib/workoutHistory';
import { useI18n, useT } from '../lib/i18n';

interface Props {
  history: HistoryEntry[];
  weightUnit: string;
  distanceUnit: string;
  onExport: (e: HistoryEntry) => void;
  onDelete: (w: WorkoutDay) => void;
}

const fmtDur = (sec: number) => {
  const m = Math.round(sec / 60);
  return m >= 60 ? `${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}` : `${m} min`;
};

/** Finished sessions, newest first, grouped by calendar day (several per day allowed). */
export const WorkoutHistory: React.FC<Props> = ({ history, weightUnit, distanceUnit, onExport, onDelete }) => {
  const t = useT();
  const { lang } = useI18n();
  const locale = lang === 'pt' ? 'pt-BR' : 'en-US';
  const [openId, setOpenId] = useState<string | null>(null);

  if (history.length === 0) {
    return (
      <div className="bg-[#131a24] border border-dashed border-[#2d3c54] rounded-xl p-10 text-center text-sm text-slate-400">
        {t('No finished workouts in the last 6 months yet. Start one in Train and tap Finish.')}
      </div>
    );
  }

  const groups: { day: string; items: HistoryEntry[] }[] = [];
  for (const e of history) {
    const day = new Date(e.start).toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' });
    const g = groups[groups.length - 1];
    if (g && g.day === day) g.items.push(e);
    else groups.push({ day, items: [e] });
  }

  return (
    <div className="space-y-5">
      {groups.map((g) => (
        <section key={g.day} className="space-y-2">
          <h3 className="text-xs font-semibold text-slate-400 capitalize">{g.day}</h3>
          {g.items.map((e) => {
            const { w } = e;
            const open = openId === w.id;
            const sets = w.exercises.flatMap((ex) => setRows(ex).filter((r) => r.done));
            const volume = sets.reduce((a, r) => a + r.load * r.reps, 0);
            const cardio = w.cardio && w.cardio.activityType !== 'none' ? w.cardio : null;
            const time = /^s\d+$/.test(w.id)
              ? new Date(e.start).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })
              : '';
            return (
              <div key={w.id} className="bg-[#131a24] border border-[#263347] rounded-xl">
                <button
                  type="button"
                  onClick={() => setOpenId(open ? null : w.id)}
                  aria-expanded={open}
                  className="w-full min-h-[56px] px-4 py-3 flex items-center justify-between gap-3 text-left"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-white truncate">{w.focus || t('Workout')}</p>
                    <p className="text-xs text-slate-400 tabular-nums">
                      {[
                        time,
                        w.durationSec ? fmtDur(w.durationSec) : '',
                        w.exercises.length ? t('{n} exercises', { n: w.exercises.length }) : '',
                        sets.length ? t('{n} sets', { n: sets.length }) : '',
                        volume ? `${Math.round(volume).toLocaleString(locale)} ${weightUnit}` : '',
                        cardio ? `${cardio.distance} ${distanceUnit}` : '',
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  </div>
                  <ChevronDown className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
                </button>

                {open && (
                  <div className="px-4 pb-4 space-y-3 border-t border-[#1e293b] pt-3">
                    {cardio && (
                      <p className="text-xs text-slate-200 inline-flex items-center gap-1.5">
                        <Footprints className="w-3.5 h-3.5 text-emerald-400" />
                        {cardio.activityType === 'run' ? t('Run') : t('Walk')} · {cardio.distance} {distanceUnit} ·{' '}
                        {fmtDur(cardio.durationMinutes * 60)}
                        {cardio.paceOrIncline ? ` · ${cardio.paceOrIncline}` : ''}
                      </p>
                    )}
                    {w.exercises.map((ex) => (
                      <div key={ex.id}>
                        <p className="text-xs font-semibold text-slate-100">{ex.name}</p>
                        <ul className="mt-0.5 text-[11px] font-mono tabular-nums text-slate-400">
                          {setRows(ex).map((r, i) => (
                            <li key={i} className={r.done ? '' : 'opacity-50'}>
                              {t('Set {n}', { n: i + 1 })}: {r.load > 0 ? `${r.load} ${weightUnit} x ` : ''}
                              {r.reps}
                              {r.rpe > 0 ? ` @ ${r.rpe}` : ''}
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                    {w.notes && <p className="text-xs text-slate-400 whitespace-pre-wrap">{w.notes}</p>}
                    <div className="flex gap-2 pt-1">
                      {w.exercises.length > 0 && (
                        <button
                          type="button"
                          onClick={() => onExport(e)}
                          className="min-h-[40px] inline-flex items-center gap-1.5 px-3 text-xs font-medium text-slate-200 bg-[#1a2332] border border-[#2d3c54] hover:bg-[#233044] rounded-lg"
                        >
                          <Copy className="w-3.5 h-3.5" />
                          {t('Export as text')}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm(t('Delete this workout from history? This cannot be undone.'))) onDelete(w);
                        }}
                        className="min-h-[40px] inline-flex items-center gap-1.5 px-3 text-xs font-medium text-rose-300 bg-[#1a2332] border border-[#2d3c54] hover:bg-rose-950/40 rounded-lg"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        {t('Delete')}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </section>
      ))}
    </div>
  );
};
