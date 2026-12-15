import { PARIS_TZ } from "./config";

/* ───────────────── Fuseau horaire (Europe/Paris) ───────────────── */

/** Décalage de Paris (en minutes) pour un instant donné (gère l'heure d'été). */
export function parisOffsetMinutes(instant: Date): number {
  const dtf = new Intl.DateTimeFormat("en-US", {
    timeZone: PARIS_TZ,
    hour12: false,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  const parts: Record<string, string> = {};
  for (const p of dtf.formatToParts(instant)) parts[p.type] = p.value;
  const asUTC = Date.UTC(
    +parts.year,
    +parts.month - 1,
    +parts.day,
    +parts.hour,
    +parts.minute,
    +parts.second
  );
  return (asUTC - instant.getTime()) / 60000;
}

/** Convertit une heure murale de Paris (année, mois 1-12, jour, minutes depuis minuit) en instant UTC. */
export function parisWallToInstant(y: number, m: number, d: number, minutesOfDay: number): Date {
  const hh = Math.floor(minutesOfDay / 60);
  const mm = minutesOfDay % 60;
  const guess = Date.UTC(y, m - 1, d, hh, mm);
  const off = parisOffsetMinutes(new Date(guess));
  return new Date(guess - off * 60000);
}

/** Composantes calendaires de Paris pour un instant. */
export function parisParts(instant: Date): { weekday: number; y: number; m: number; d: number } {
  const dtf = new Intl.DateTimeFormat("en-US", {
    timeZone: PARIS_TZ,
    weekday: "short",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const parts: Record<string, string> = {};
  for (const p of dtf.formatToParts(instant)) parts[p.type] = p.value;
  const wd: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  return { weekday: wd[parts.weekday], y: +parts.year, m: +parts.month, d: +parts.day };
}

const pad = (n: number) => String(n).padStart(2, "0");
export const dayKey = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`;

export function formatTime(instant: Date): string {
  return new Intl.DateTimeFormat("fr-FR", {
    timeZone: PARIS_TZ,
    hour: "2-digit",
    minute: "2-digit",
  }).format(instant);
}

export function formatDayLong(instant: Date): string {
  return new Intl.DateTimeFormat("fr-FR", {
    timeZone: PARIS_TZ,
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(instant);
}

export function formatFull(instant: Date): string {
  return new Intl.DateTimeFormat("fr-FR", {
    timeZone: PARIS_TZ,
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
  }).format(instant);
}

/* ───────────────── Calcul des créneaux ───────────────── */

export type AvailRule = { staff_id: string; weekday: number; start_min: number; end_min: number };
export type AvailException = {
  staff_id: string;
  day: string; // YYYY-MM-DD
  start_min: number;
  end_min: number;
  kind: "open" | "block";
};
export type BookedAppt = { starts_at: string };

export type SlotDay = {
  dayKey: string;
  label: string;
  slots: { startISO: string; time: string }[];
};

type Interval = { start: number; end: number };

/** Soustrait un intervalle [b.start,b.end] d'une liste d'intervalles. */
function subtract(intervals: Interval[], b: Interval): Interval[] {
  const out: Interval[] = [];
  for (const iv of intervals) {
    if (b.end <= iv.start || b.start >= iv.end) {
      out.push(iv); // pas de chevauchement
      continue;
    }
    if (b.start > iv.start) out.push({ start: iv.start, end: Math.min(b.start, iv.end) });
    if (b.end < iv.end) out.push({ start: Math.max(b.end, iv.start), end: iv.end });
  }
  return out;
}

/**
 * Calcule les jours de créneaux disponibles (agrégés sur tous les conseillers).
 * Un créneau est proposé si le nombre de conseillers libres dépasse le nombre
 * de RDV actifs déjà placés sur ce créneau.
 */
export function computeSlotDays(opts: {
  now: Date;
  rules: AvailRule[];
  exceptions: AvailException[];
  appointments: BookedAppt[];
  horizonDays: number;
  slotMinutes: number;
  minLeadMinutes: number;
}): SlotDay[] {
  const { now, rules, exceptions, appointments, horizonDays, slotMinutes, minLeadMinutes } = opts;
  const minInstant = now.getTime() + minLeadMinutes * 60000;

  // RDV actifs regroupés par ms de début.
  const takenCount = new Map<number, number>();
  for (const a of appointments) {
    const t = new Date(a.starts_at).getTime();
    takenCount.set(t, (takenCount.get(t) ?? 0) + 1);
  }

  // Conseillers distincts disposant d'au moins une règle/exception.
  const staffIds = new Set<string>();
  rules.forEach((r) => staffIds.add(r.staff_id));
  exceptions.forEach((e) => staffIds.add(e.staff_id));

  const days: SlotDay[] = [];

  for (let offset = 0; offset <= horizonDays; offset++) {
    const dayInstant = new Date(now.getTime() + offset * 86400000);
    const { weekday, y, m, d } = parisParts(dayInstant);
    const key = dayKey(y, m, d);

    // Fenêtres de disponibilité par conseiller pour ce jour.
    const windowsByStaff = new Map<string, Interval[]>();
    for (const sid of staffIds) {
      let windows: Interval[] = [];
      for (const r of rules) {
        if (r.staff_id === sid && r.weekday === weekday) {
          windows.push({ start: r.start_min, end: r.end_min });
        }
      }
      for (const e of exceptions) {
        if (e.staff_id === sid && e.day === key && e.kind === "open") {
          windows.push({ start: e.start_min, end: e.end_min });
        }
      }
      for (const e of exceptions) {
        if (e.staff_id === sid && e.day === key && e.kind === "block") {
          windows = subtract(windows, { start: e.start_min, end: e.end_min });
        }
      }
      if (windows.length) windowsByStaff.set(sid, windows);
    }

    if (windowsByStaff.size === 0) continue;

    const slots: { startISO: string; time: string }[] = [];
    for (let s = 0; s + slotMinutes <= 1440; s += slotMinutes) {
      // Capacité = nombre de conseillers couvrant [s, s+slot].
      let capacity = 0;
      for (const windows of windowsByStaff.values()) {
        if (windows.some((w) => w.start <= s && w.end >= s + slotMinutes)) capacity++;
      }
      if (capacity === 0) continue;

      const instant = parisWallToInstant(y, m, d, s);
      if (instant.getTime() < minInstant) continue;

      const taken = takenCount.get(instant.getTime()) ?? 0;
      if (taken >= capacity) continue;

      slots.push({ startISO: instant.toISOString(), time: formatTime(instant) });
    }

    if (slots.length) {
      days.push({ dayKey: key, label: formatDayLong(dayInstant), slots });
    }
  }

  return days;
}

/** Nombre de conseillers libres sur un créneau précis (pour l'attribution admin). */
export function staffFreeAt(opts: {
  startISO: string;
  slotMinutes: number;
  rules: AvailRule[];
  exceptions: AvailException[];
}): Set<string> {
  const { startISO, slotMinutes, rules, exceptions } = opts;
  const instant = new Date(startISO);
  const { weekday, y, m, d } = parisParts(instant);
  const key = dayKey(y, m, d);
  // minutes depuis minuit (Paris) du créneau
  const s = Math.round((instant.getTime() - parisWallToInstant(y, m, d, 0).getTime()) / 60000);

  const free = new Set<string>();
  const staffIds = new Set<string>();
  rules.forEach((r) => staffIds.add(r.staff_id));
  exceptions.forEach((e) => staffIds.add(e.staff_id));

  for (const sid of staffIds) {
    let windows: Interval[] = [];
    for (const r of rules) {
      if (r.staff_id === sid && r.weekday === weekday) windows.push({ start: r.start_min, end: r.end_min });
    }
    for (const e of exceptions) {
      if (e.staff_id === sid && e.day === key && e.kind === "open") {
        windows.push({ start: e.start_min, end: e.end_min });
      }
    }
    for (const e of exceptions) {
      if (e.staff_id === sid && e.day === key && e.kind === "block") {
        windows = subtract(windows, { start: e.start_min, end: e.end_min });
      }
    }
    if (windows.some((w) => w.start <= s && w.end >= s + slotMinutes)) free.add(sid);
  }
  return free;
}
