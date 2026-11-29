import { ExerciseItem, SetLog, WorkoutDay } from '../types';
import { foldText } from './foodDb';

/** Workouts are saved one doc per finished session (id "s<start ms>"); older docs were week/day slots ("w3_d1"). */

export const HISTORY_DAYS = 183; // ~6 months shown in History

const millis = (v: unknown): number =>
  (v as { toMillis?: () => number } | undefined)?.toMillis?.() ?? 0;

/** When the session started. Legacy slot docs get their calendar day from the program start date. */
export function workoutStart(w: WorkoutDay, programStart: string): number {
  const m = /^s(\d{12,14})$/.exec(w.id);
  if (m) return Number(m[1]);
  if (/^w\d+_d\d$/.test(w.id) && /^\d{4}-\d{2}-\d{2}$/.test(programStart)) {
    const [y, mo, d] = programStart.split('-').map(Number);
    return new Date(y, mo - 1, d + (w.weekNumber - 1) * 7 + w.dayIndex, 12).getTime();
  }
  const end = millis(w.updatedAt) || millis(w.createdAt);
  return end - (w.durationSec ?? 0) * 1000;
}

export function setRows(ex: ExerciseItem): SetLog[] {
  if (ex.setLog && ex.setLog.length > 0) return ex.setLog;
  const reps = parseInt(ex.reps, 10) || 0;
  const load = ex.actualLoad > 0 ? ex.actualLoad : ex.targetLoad;
  return Array.from({ length: Math.max(1, ex.sets) }, () => ({ reps, load, rpe: 0, done: ex.completed }));
}

/** Something was actually trained: completed, a ticked set, or a finished run/walk. */
export function isLogged(w: WorkoutDay): boolean {
  if (w.isRestDay) return false;
  if (w.completed) return true;
  if (w.cardio && w.cardio.activityType !== 'none' && w.cardio.completed) return true;
  return w.exercises.some((ex) => setRows(ex).some((r) => r.done));
}

export interface HistoryEntry {
  w: WorkoutDay;
  start: number;
}

export function buildHistory(workouts: WorkoutDay[], programStart: string, now = Date.now()): HistoryEntry[] {
  const from = now - HISTORY_DAYS * 864e5;
  return workouts
    .filter(isLogged)
    .map((w) => ({ w, start: workoutStart(w, programStart) }))
    .filter((e) => e.start >= from && e.start <= now + 864e5)
    .sort((a, b) => b.start - a.start);
}

export const exerciseKey = (name: string) => foldText(name).replace(/\s+/g, ' ').trim();

/**
 * Last time each exercise was trained before `before`: its ticked sets, or every set with a load
 * when nothing was ticked (people often fill weights without ticking).
 */
export function previousSets(history: HistoryEntry[], before: number): Map<string, SetLog[]> {
  const map = new Map<string, SetLog[]>();
  for (const { w, start } of history) {
    if (start >= before) continue;
    for (const ex of w.exercises) {
      const k = exerciseKey(ex.name);
      if (!k || map.has(k)) continue; // history is newest first: first hit wins
      const rows = setRows(ex);
      const done = rows.filter((r) => r.done);
      const used = done.length > 0 ? done : rows.filter((r) => r.load > 0 || r.reps > 0);
      if (used.length > 0) map.set(k, used);
    }
  }
  return map;
}
