const IST_OFFSET_MS = 330 * 60 * 1000; // Asia/Kolkata UTC+05:30

export interface ShiftRule {
  id: number;
  code: string;
  name: string;
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  gracePeriodMins: number;
  halfDayAfterMins: number;
  minWorkHoursFullDay: number;
  minWorkHoursHalfDay: number;
  weeklyOffDay: number; // 1=Mon .. 7=Sun
  attendanceMode?: 'shift_wise' | 'free'; // shift_wise = fixed start + grace; free = completed configured hours -> Present
}

export interface MusterPunchInput {
  uuid: string;
  userId: number;
  siteId: number;
  punchType: 'check_in' | 'check_out';
  punchedAt: Date;
  latitude?: number | string | null;
  longitude?: number | string | null;
  distanceMeters: number;
  geofenceVerified: boolean;
  photoUrl: string;
  remarks: string | null;
}

export interface HolidayInput {
  holidayDate: string; // YYYY-MM-DD
  name: string;
  siteId: number | null;
  isPaid: boolean;
}

export interface LeaveInput {
  fromDate: string; // YYYY-MM-DD
  toDate: string; // YYYY-MM-DD
  daysCount: number;
  halfDayPart: string | null;
  leaveCode: string;
  isPaid: boolean;
}

export interface WeekOffOverrideInput {
  offDate: string; // YYYY-MM-DD
  overrideType: 'wo' | 'working';
  note?: string | null;
}

export interface ComputedDaySummary {
  date: string; // YYYY-MM-DD
  code: 'P' | 'LT' | 'HD' | 'A' | 'L' | 'WO' | 'H' | '-';
  status: 'present' | 'late' | 'half_day' | 'absent' | 'leave' | 'weekly_off' | 'holiday' | 'upcoming';
  workedMinutes: number;
  breakMinutes: number;
  overtimeMinutes: number;
  isLate: boolean;
  hasMissedPunchOut: boolean;
  firstInIso: string | null;
  lastOutIso: string | null;
  note: string | null;
  punches: Array<{
    uuid: string;
    siteId: number;
    punchType: 'check_in' | 'check_out';
    punchedAt: string;
    latitude: number | null;
    longitude: number | null;
    distanceMeters: number;
    geofenceVerified: boolean;
    photoUrl: string;
    remarks: string | null;
  }>;
}

export function toIstDateKey(utcDate: Date): string {
  const ist = new Date(utcDate.getTime() + IST_OFFSET_MS);
  const y = ist.getUTCFullYear();
  const m = String(ist.getUTCMonth() + 1).padStart(2, '0');
  const d = String(ist.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getIstMinutesOfDay(utcDate: Date): number {
  const ist = new Date(utcDate.getTime() + IST_OFFSET_MS);
  return ist.getUTCHours() * 60 + ist.getUTCMinutes();
}

export function getIsoWeekdayForDateKey(dateKey: string): number {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y || 2026, (m || 1) - 1, d || 1));
  const jsDay = dt.getUTCDay(); // 0=Sun .. 6=Sat
  return jsDay === 0 ? 7 : jsDay;
}

export function parseHhMmMinutes(hhmm: string, fallback: number): number {
  const parts = (hhmm || '').split(':');
  if (parts.length !== 2) return fallback;
  const h = Number(parts[0]);
  const m = Number(parts[1]);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return fallback;
  return h * 60 + m;
}

/** Parses CSV weekday strings ("6,7") or numeric arrays into sorted ISO weekdays (1=Mon..7=Sun). */
export function parseWeeklyOffDays(raw?: string | number[] | null): number[] {
  const items = Array.isArray(raw)
    ? raw.map((n) => Number(n))
    : typeof raw === 'string'
      ? raw.split(',').map((part) => Number(part.trim()))
      : [];
  return Array.from(new Set(items.filter((n) => Number.isInteger(n) && n >= 1 && n <= 7))).sort(
    (a, b) => a - b,
  );
}

/** Serializes ISO weekdays (1..7) into canonical DB storage string or null when empty. */
export function serializeWeeklyOffDays(days?: number[] | null): string | null {
  const normalized = parseWeeklyOffDays(days);
  return normalized.length > 0 ? normalized.join(',') : null;
}

/** Verifies YYYY-MM-DD is a genuine calendar date (e.g. rejects 2026-02-30). */
export function isValidIsoDateKey(dateKey: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return false;
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y!, m! - 1, d!));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m! - 1 &&
    dt.getUTCDate() === d
  );
}

export function computeMonthlyEmployeeSummaries(params: {
  monthKey: string; // YYYY-MM
  shift: ShiftRule;
  punches: MusterPunchInput[];
  holidays: HolidayInput[];
  approvedLeaves: LeaveInput[];
  userSiteIds?: number[];
  weeklyOffDays?: number[]; // Admin-decided recurring ISO weekdays per user (when omitted, falls back to shift.weeklyOffDay)
  weekOffOverrides?: WeekOffOverrideInput[];
  now?: Date;
}): ComputedDaySummary[] {
  const [yearNum, monthNum] = params.monthKey.split('-').map(Number);
  const year = yearNum || new Date().getUTCFullYear();
  const month = monthNum || 1;
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const now = params.now ?? new Date();
  const todayKey = toIstDateKey(now);

  const punchesByDay = new Map<string, MusterPunchInput[]>();
  for (const p of params.punches) {
    const key = toIstDateKey(p.punchedAt);
    const list = punchesByDay.get(key) ?? [];
    list.push(p);
    punchesByDay.set(key, list);
  }

  const holidayMap = new Map<string, HolidayInput>();
  for (const h of params.holidays) {
    if (
      h.siteId === null ||
      !params.userSiteIds ||
      params.userSiteIds.includes(h.siteId)
    ) {
      holidayMap.set(h.holidayDate, h);
    }
  }

  const shiftStartMins = parseHhMmMinutes(params.shift.startTime, 9 * 60);
  const graceDeadlineMins = shiftStartMins + params.shift.gracePeriodMins;
  const fullDayMins = Math.round(params.shift.minWorkHoursFullDay * 60);
  const halfDayMins = Math.round(params.shift.minWorkHoursHalfDay * 60);

  const recurringOffSet = new Set<number>(
    params.weeklyOffDays !== undefined
      ? parseWeeklyOffDays(params.weeklyOffDays)
      : params.shift.weeklyOffDay >= 1 && params.shift.weeklyOffDay <= 7
        ? [params.shift.weeklyOffDay]
        : [],
  );
  const weekOffOverrideMap = new Map<string, WeekOffOverrideInput>();
  for (const ov of params.weekOffOverrides ?? []) {
    weekOffOverrideMap.set(ov.offDate, ov);
  }

  const summaries: ComputedDaySummary[] = [];

  for (let day = 1; day <= daysInMonth; day++) {
    const dateKey = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const dayPunches = (punchesByDay.get(dateKey) ?? []).sort(
      (a, b) => a.punchedAt.getTime() - b.punchedAt.getTime(),
    );

    const sessions: Array<{ inAt: Date; outAt: Date | null }> = [];
    let openIn: Date | null = null;
    for (const p of dayPunches) {
      if (p.punchType === 'check_in') {
        if (openIn) {
          sessions.push({ inAt: openIn, outAt: p.punchedAt });
        }
        openIn = p.punchedAt;
      } else if (openIn) {
        sessions.push({ inAt: openIn, outAt: p.punchedAt });
        openIn = null;
      }
    }

    let hasMissedPunchOut = false;
    if (openIn) {
      if (dateKey === todayKey) {
        sessions.push({ inAt: openIn, outAt: now });
      } else {
        // Past day left open -> do NOT inflate hours up to DateTime.now()
        hasMissedPunchOut = true;
        sessions.push({ inAt: openIn, outAt: null });
      }
    }

    let workedMinutes = 0;
    for (const s of sessions) {
      if (s.outAt && s.outAt.getTime() > s.inAt.getTime()) {
        workedMinutes += Math.round((s.outAt.getTime() - s.inAt.getTime()) / 60000);
      }
    }

    let breakMinutes = 0;
    for (let i = 1; i < sessions.length; i++) {
      const prevOut = sessions[i - 1]?.outAt;
      const curIn = sessions[i]?.inAt;
      if (prevOut && curIn && curIn.getTime() > prevOut.getTime()) {
        breakMinutes += Math.round((curIn.getTime() - prevOut.getTime()) / 60000);
      }
    }

    const firstIn = dayPunches.find((p) => p.punchType === 'check_in') ?? null;
    const lastOut = [...dayPunches].reverse().find((p) => p.punchType === 'check_out') ?? null;
    const isFreeMode = params.shift.attendanceMode === 'free';
    const isLate = isFreeMode
      ? false
      : firstIn
        ? getIstMinutesOfDay(firstIn.punchedAt) > graceDeadlineMins
        : false;
    const lateByMins = isFreeMode
      ? 0
      : firstIn
        ? Math.max(0, getIstMinutesOfDay(firstIn.punchedAt) - shiftStartMins)
        : 0;

    const holiday = holidayMap.get(dateKey);
    const leave = params.approvedLeaves.find(
      (l) => dateKey >= l.fromDate && dateKey <= l.toDate,
    );
    const isoWeekday = getIsoWeekdayForDateKey(dateKey);
    const weekOffOverride = weekOffOverrideMap.get(dateKey);
    const isWeeklyOff = weekOffOverride
      ? weekOffOverride.overrideType === 'wo'
      : recurringOffSet.has(isoWeekday);
    const isFuture = dateKey > todayKey;

    let code: ComputedDaySummary['code'] = 'A';
    let status: ComputedDaySummary['status'] = 'absent';
    let note: string | null = null;

    if (dayPunches.length > 0) {
      if (workedMinutes >= fullDayMins && lateByMins < params.shift.halfDayAfterMins) {
        code = isLate ? 'LT' : 'P';
        status = isLate ? 'late' : 'present';
      } else if (
        workedMinutes >= halfDayMins ||
        (dateKey === todayKey && openIn !== null) ||
        hasMissedPunchOut
      ) {
        if (dateKey === todayKey && openIn !== null && workedMinutes < fullDayMins) {
          code = isLate ? 'LT' : 'P';
          status = isLate ? 'late' : 'present';
        } else {
          code = 'HD';
          status = 'half_day';
          if (hasMissedPunchOut) {
            note = 'Missed check-out punch';
          }
        }
      } else {
        code = 'A';
        status = 'absent';
      }
      if (!note && isWeeklyOff) {
        note = 'Worked on Week Off';
      }
    } else if (leave) {
      code = leave.halfDayPart ? 'HD' : 'L';
      status = leave.halfDayPart ? 'half_day' : 'leave';
      note = `${leave.leaveCode} approved`;
    } else if (holiday) {
      code = 'H';
      status = 'holiday';
      note = holiday.name;
    } else if (isWeeklyOff) {
      code = 'WO';
      status = 'weekly_off';
      note = weekOffOverride?.note?.trim() || null;
    } else if (isFuture) {
      code = '-';
      status = 'upcoming';
    } else {
      code = 'A';
      status = 'absent';
    }

    const overtimeMinutes = Math.max(0, workedMinutes - fullDayMins);

    summaries.push({
      date: dateKey,
      code,
      status,
      workedMinutes,
      breakMinutes,
      overtimeMinutes,
      isLate,
      hasMissedPunchOut,
      firstInIso: firstIn ? firstIn.punchedAt.toISOString() : null,
      lastOutIso: lastOut ? lastOut.punchedAt.toISOString() : null,
      note,
      punches: dayPunches.map((p) => ({
        uuid: p.uuid,
        siteId: p.siteId,
        punchType: p.punchType,
        punchedAt: p.punchedAt.toISOString(),
        latitude: p.latitude !== undefined && p.latitude !== null ? Number(p.latitude) : null,
        longitude: p.longitude !== undefined && p.longitude !== null ? Number(p.longitude) : null,
        distanceMeters: p.distanceMeters,
        geofenceVerified: p.geofenceVerified,
        photoUrl: p.photoUrl,
        remarks: p.remarks,
      })),
    });
  }

  return summaries;
}
