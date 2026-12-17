import { Priority, Recurrence, Task } from '../types/todo';

export function toISODate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getTodayISO(): string {
  return toISODate(new Date());
}

export function addDaysISO(baseISO: string, days: number): string {
  const [y, m, d] = baseISO.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  return toISODate(dt);
}

export function parseISODate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function getGreetingDE(now: Date = new Date()): string {
  const hour = now.getHours();
  if (hour >= 5 && hour < 11) return 'Guten Morgen';
  if (hour >= 11 && hour < 18) return 'Guten Tag';
  if (hour >= 18 && hour < 22) return 'Guten Abend';
  return 'Gute Nacht';
}

export function formatLongDateDE(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('de-DE', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(date);
}

export function formatShortDateDE(iso: string): string {
  const date = parseISODate(iso);
  return new Intl.DateTimeFormat('de-DE', {
    day: '2-digit',
    month: 'short',
  }).format(date);
}

export function formatRelativeDateDE(iso: string | null, dueTime: string | null = null): string {
  if (!iso) return dueTime ? `Um ${dueTime}` : 'Kein Datum';
  const today = getTodayISO();
  const tomorrow = addDaysISO(today, 1);
  const yesterday = addDaysISO(today, -1);

  let label: string;
  if (iso === today) {
    label = 'Heute';
  } else if (iso === tomorrow) {
    label = 'Morgen';
  } else if (iso === yesterday) {
    label = 'Gestern';
  } else {
    const dt = parseISODate(iso);
    const sameYear = dt.getFullYear() === new Date().getFullYear();
    label = new Intl.DateTimeFormat('de-DE', {
      day: '2-digit',
      month: 'short',
      ...(sameYear ? {} : { year: 'numeric' }),
    }).format(dt);
  }

  return dueTime ? `${label}, ${dueTime}` : label;
}

export function getPriorityLabelDE(priority: Priority): string {
  switch (priority) {
    case 'high':
      return 'Hoch';
    case 'medium':
      return 'Mittel';
    case 'low':
      return 'Niedrig';
  }
}

export function getPriorityWeight(priority: Priority): number {
  switch (priority) {
    case 'high':
      return 3;
    case 'medium':
      return 2;
    case 'low':
      return 1;
  }
}

export function getRecurrenceLabelDE(recurrence: Recurrence): string {
  switch (recurrence) {
    case 'none':
      return 'Einmalig';
    case 'daily':
      return 'Täglich';
    case 'weekdays':
      return 'Werktags (Mo–Fr)';
    case 'weekly':
      return 'Wöchentlich';
    case 'monthly':
      return 'Monatlich';
  }
}

export function getRecurrenceShortDE(recurrence: Recurrence): string {
  switch (recurrence) {
    case 'none':
      return '';
    case 'daily':
      return 'Täglich';
    case 'weekdays':
      return 'Mo–Fr';
    case 'weekly':
      return 'Wöchentlich';
    case 'monthly':
      return 'Monatlich';
  }
}

/**
 * Determines whether a task (one-time or recurring) applies to a specific ISO date.
 */
export function isTaskScheduledOnDate(task: Task, targetISO: string): boolean {
  if (task.recurrence === 'none') {
    return task.dueDate === targetISO;
  }

  // Anchor start date: task.dueDate if set, otherwise creation date
  const anchorISO = task.dueDate ?? task.createdAt.slice(0, 10);
  if (targetISO < anchorISO) {
    return false;
  }

  const targetDate = parseISODate(targetISO);
  const anchorDate = parseISODate(anchorISO);

  switch (task.recurrence) {
    case 'daily':
      return true;
    case 'weekdays': {
      const dow = targetDate.getDay();
      return dow >= 1 && dow <= 5;
    }
    case 'weekly':
      return targetDate.getDay() === anchorDate.getDay();
    case 'monthly': {
      const targetDay = targetDate.getDate();
      const anchorDay = anchorDate.getDate();
      const lastDayOfTargetMonth = new Date(
        targetDate.getFullYear(),
        targetDate.getMonth() + 1,
        0
      ).getDate();
      return targetDay === Math.min(anchorDay, lastDayOfTargetMonth);
    }
  }
}

/**
 * Checks if a task is considered completed for a given date (defaults to today).
 */
export function isTaskCompletedOnDate(task: Task, targetISO: string = getTodayISO()): boolean {
  if (task.recurrence === 'none') {
    return task.completed;
  }
  return task.completedDates.includes(targetISO);
}

/**
 * Checks if a task is overdue as of right now (for one-time tasks, or recurring tasks due earlier today with a past time).
 */
export function isTaskOverdue(task: Task, now: Date = new Date()): boolean {
  const todayISO = toISODate(now);
  if (isTaskCompletedOnDate(task, todayISO)) return false;

  if (task.recurrence === 'none') {
    if (!task.dueDate) return false;
    if (task.dueDate < todayISO) return true;
    if (task.dueDate === todayISO && task.dueTime) {
      const currentHHMM = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      return task.dueTime < currentHHMM;
    }
    return false;
  }

  // Recurring task: overdue only if scheduled today and dueTime has passed
  if (isTaskScheduledOnDate(task, todayISO) && task.dueTime) {
    const currentHHMM = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    return task.dueTime < currentHHMM;
  }

  return false;
}

/**
 * Computes consecutive days completed up to today (or yesterday) for recurring tasks.
 */
export function getRecurringStreak(task: Task): number {
  if (task.recurrence === 'none' || task.completedDates.length === 0) return 0;
  const completedSet = new Set(task.completedDates);
  const today = getTodayISO();
  let cursor = completedSet.has(today) ? today : addDaysISO(today, -1);
  let streak = 0;

  for (let i = 0; i < 365; i++) {
    if (isTaskScheduledOnDate(task, cursor)) {
      if (completedSet.has(cursor)) {
        streak += 1;
      } else {
        break;
      }
    }
    cursor = addDaysISO(cursor, -1);
  }
  return streak;
}

export interface CalendarCell {
  iso: string;
  day: number;
  inCurrentMonth: boolean;
  isToday: boolean;
}

export function getMonthGrid(year: number, monthIndex: number): CalendarCell[] {
  const todayISO = getTodayISO();
  const firstOfMonth = new Date(year, monthIndex, 1);
  // Monday = 0 ... Sunday = 6
  const startOffset = (firstOfMonth.getDay() + 6) % 7;
  const gridStart = new Date(year, monthIndex, 1 - startOffset);

  const cells: CalendarCell[] = [];
  for (let i = 0; i < 42; i++) {
    const dt = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + i);
    const iso = toISODate(dt);
    cells.push({
      iso,
      day: dt.getDate(),
      inCurrentMonth: dt.getMonth() === monthIndex,
      isToday: iso === todayISO,
    });
  }
  return cells;
}

export function formatMonthYearDE(year: number, monthIndex: number): string {
  return new Intl.DateTimeFormat('de-DE', {
    month: 'long',
    year: 'numeric',
  }).format(new Date(year, monthIndex, 1));
}
