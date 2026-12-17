import React, { useMemo, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { ArrowRight, Plus, Repeat, SlidersHorizontal, Sparkles } from 'lucide-react';
import { AppView, Category, Task } from '../types/todo';
import {
  formatLongDateDE,
  getGreetingDE,
  getPriorityWeight,
  getRecurringStreak,
  getTodayISO,
  isTaskCompletedOnDate,
  isTaskOverdue,
  isTaskScheduledOnDate,
} from '../utils/date';
import { TaskRow } from './TaskRow';

interface DashboardViewProps {
  tasks: Task[];
  categories: Category[];
  userName: string;
  onToggleTask: (id: string, dateISO: string) => void;
  onEditTask: (task: Task) => void;
  onDeleteTask: (id: string) => void;
  onQuickAdd: (title: string) => void;
  onOpenNewTask: (prefill?: { title?: string; dueDate?: string }) => void;
  onOpenSmartImport: () => void;
  onNavigateView: (view: AppView, categoryId?: string | null) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  tasks,
  categories,
  userName,
  onToggleTask,
  onEditTask,
  onDeleteTask,
  onQuickAdd,
  onOpenNewTask,
  onOpenSmartImport,
  onNavigateView,
}) => {
  const [quickTitle, setQuickTitle] = useState('');
  const todayISO = getTodayISO();

  const categoryMap = useMemo(() => {
    const map = new Map<string, Category>();
    for (const c of categories) map.set(c.id, c);
    return map;
  }, [categories]);

  const stats = useMemo(() => {
    const todayScheduled = tasks.filter((t) => isTaskScheduledOnDate(t, todayISO));
    const todayCompleted = todayScheduled.filter((t) => isTaskCompletedOnDate(t, todayISO));
    const overdueTasks = tasks.filter((t) => isTaskOverdue(t));

    // Open across entire list (one-time not completed, or recurring not completed today)
    const openTotal = tasks.filter((t) => !isTaskCompletedOnDate(t, todayISO)).length;
    const completedTotal = tasks.filter((t) => isTaskCompletedOnDate(t, todayISO)).length;

    const todayPercent =
      todayScheduled.length > 0
        ? Math.round((todayCompleted.length / todayScheduled.length) * 100)
        : 0;

    return {
      todayScheduled,
      todayCompletedCount: todayCompleted.length,
      todayTotalCount: todayScheduled.length,
      todayPercent,
      overdueTasks,
      openTotal,
      completedTotal,
    };
  }, [tasks, todayISO]);

  // Focus feed: Overdue tasks + Today's scheduled tasks, open first then by priority & time
  const focusTasks = useMemo(() => {
    const ids = new Set<string>();
    const combined: Task[] = [];
    for (const t of stats.overdueTasks) {
      ids.add(t.id);
      combined.push(t);
    }
    for (const t of stats.todayScheduled) {
      if (!ids.has(t.id)) {
        ids.add(t.id);
        combined.push(t);
      }
    }

    return combined.sort((a, b) => {
      const aDone = isTaskCompletedOnDate(a, todayISO) ? 1 : 0;
      const bDone = isTaskCompletedOnDate(b, todayISO) ? 1 : 0;
      if (aDone !== bDone) return aDone - bDone;

      const aOver = isTaskOverdue(a) ? 1 : 0;
      const bOver = isTaskOverdue(b) ? 1 : 0;
      if (aOver !== bOver) return bOver - aOver;

      const pDiff = getPriorityWeight(b.priority) - getPriorityWeight(a.priority);
      if (pDiff !== 0) return pDiff;

      return (a.dueTime ?? '99:99').localeCompare(b.dueTime ?? '99:99');
    });
  }, [stats.overdueTasks, stats.todayScheduled, todayISO]);

  const recurringTasks = useMemo(
    () => tasks.filter((t) => t.recurrence !== 'none'),
    [tasks]
  );

  const categoryBreakdown = useMemo(() => {
    return categories.map((cat) => {
      const catTasks = tasks.filter((t) => t.categoryId === cat.id);
      const open = catTasks.filter((t) => !isTaskCompletedOnDate(t, todayISO)).length;
      const done = catTasks.length - open;
      return {
        category: cat,
        total: catTasks.length,
        open,
        done,
      };
    });
  }, [categories, tasks, todayISO]);

  const handleQuickSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = quickTitle.trim();
    if (!trimmed) return;
    onQuickAdd(trimmed);
    setQuickTitle('');
  };

  const greeting = getGreetingDE();
  const formattedDate = formatLongDateDE();

  // SVG Ring math
  const ringRadius = 26;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - stats.todayPercent / 100);

  return (
    <div className="space-y-8">
      {/* Personal Greeting & Date */}
      <section className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[13px] font-medium text-slate-500 dark:text-[#8E96A4]">
            {formattedDate}
          </p>
          <h1 className="mt-1 font-display text-[28px] font-semibold tracking-tight text-slate-900 dark:text-[#F5F7FA] sm:text-[34px]">
            {greeting}
            {userName.trim() ? `, ${userName.trim()}` : ''}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenSmartImport}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 active:scale-[0.98] dark:border-white/[0.09] dark:bg-[#131519] dark:text-[#E2E6EC] dark:hover:bg-[#1B1F27] whitespace-nowrap shrink-0"
          >
            <Sparkles className="h-4 w-4 text-[#5E8BFF]" />
            <span>Text / ChatGPT importieren</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenNewTask({ dueDate: todayISO })}
            className="hidden min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#5E8BFF] px-4 py-2.5 text-sm font-medium text-white transition-all hover:bg-[#4E7CF5] active:scale-[0.98] whitespace-nowrap shrink-0 sm:inline-flex"
          >
            <Plus className="h-4 w-4" />
            <span>Neue Aufgabe</span>
          </button>
        </div>
      </section>

      {/* Quick Capture Bar */}
      <form
        onSubmit={handleQuickSubmit}
        className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-3.5 py-2 transition-colors focus-within:border-[#5E8BFF]/60 dark:border-white/[0.08] dark:bg-[#131519]"
      >
        <Plus className="ml-1 h-5 w-5 shrink-0 text-slate-400 dark:text-[#636B78]" aria-hidden="true" />
        <input
          type="text"
          value={quickTitle}
          onChange={(e) => setQuickTitle(e.target.value)}
          placeholder="Neue Aufgabe für heute schnell erfassen…"
          aria-label="Schnelle Aufgabe für heute"
          className="min-h-[44px] w-full bg-transparent text-[15px] text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-[#F2F4F7] dark:placeholder:text-[#636B78]"
        />
        {quickTitle.trim() && (
          <button
            type="button"
            onClick={() => {
              const title = quickTitle.trim();
              setQuickTitle('');
              onOpenNewTask({ title, dueDate: todayISO });
            }}
            aria-label="Mit Details erstellen"
            title="Mit Datum, Priorität und Notiz bearbeiten"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-[#8E96A4] dark:hover:bg-white/[0.06] dark:hover:text-white"
          >
            <SlidersHorizontal className="h-4 w-4" />
          </button>
        )}
        <button
          type="submit"
          disabled={!quickTitle.trim()}
          className="min-h-[40px] shrink-0 rounded-xl bg-slate-900 px-4 py-2 text-xs font-medium text-white transition-all disabled:opacity-35 hover:bg-slate-800 dark:bg-[#5E8BFF] dark:hover:bg-[#4E7CF5] whitespace-nowrap"
        >
          Hinzufügen
        </button>
      </form>

      {/* Single-elevation Summary Bar (Progress Ring + 3 tabular metrics) */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/[0.07] dark:bg-[#131519]">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="relative flex h-16 w-16 shrink-0 items-center justify-center">
              <svg className="h-16 w-16 -rotate-90" viewBox="0 0 64 64" aria-hidden="true">
                <circle
                  cx="32"
                  cy="32"
                  r={ringRadius}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="4.5"
                  className="text-slate-100 dark:text-white/[0.07]"
                />
                <circle
                  cx="32"
                  cy="32"
                  r={ringRadius}
                  fill="none"
                  stroke="#5E8BFF"
                  strokeWidth="4.5"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                  className="transition-all duration-500 ease-out"
                />
              </svg>
              <span className="font-mono-num absolute text-[13px] font-semibold text-slate-900 dark:text-[#F2F4F7]">
                {stats.todayPercent}%
              </span>
            </div>
            <div>
              <p className="text-[13px] text-slate-500 dark:text-[#8E96A4]">Tagesfortschritt</p>
              <p className="mt-0.5 font-display text-lg font-semibold text-slate-900 dark:text-white tabular-nums">
                {stats.todayCompletedCount} von {stats.todayTotalCount} erledigt
              </p>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-[#78808E]">
                {stats.todayTotalCount === 0
                  ? 'Heute noch nichts geplant.'
                  : stats.todayCompletedCount === stats.todayTotalCount
                  ? 'Alle Aufgaben für heute geschafft.'
                  : `${stats.todayTotalCount - stats.todayCompletedCount} noch offen für heute.`}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 divide-x divide-slate-200/80 border-t border-slate-200/75 pt-4 dark:divide-white/[0.07] dark:border-white/[0.07] sm:border-t-0 sm:pt-0">
            <div className="pr-4 sm:px-5">
              <p className="text-xs text-slate-500 dark:text-[#8E96A4]">Offen</p>
              <p className="font-mono-num mt-1 text-xl font-semibold text-slate-900 dark:text-white">
                {stats.openTotal}
              </p>
            </div>
            <div className="px-4 sm:px-5">
              <p className="text-xs text-slate-500 dark:text-[#8E96A4]">Erledigt</p>
              <p className="font-mono-num mt-1 text-xl font-semibold text-[#38B28B]">
                {stats.completedTotal}
              </p>
            </div>
            <div className="pl-4 sm:pl-5">
              <p className="text-xs text-slate-500 dark:text-[#8E96A4]">Überfällig</p>
              <p
                className={`font-mono-num mt-1 text-xl font-semibold ${
                  stats.overdueTasks.length > 0
                    ? 'text-[#EF6461]'
                    : 'text-slate-900 dark:text-white'
                }`}
              >
                {stats.overdueTasks.length}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Main Responsive 2-Column Content */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left: Today's Focus List */}
        <section className="lg:col-span-7">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-[#F2F4F7]">
              Heute im Fokus
            </h2>
            <button
              type="button"
              onClick={() => onNavigateView('tasks')}
              className="inline-flex min-h-[40px] items-center gap-1.5 text-[13px] font-medium text-[#5E8BFF] transition-colors hover:text-[#4E7CF5] whitespace-nowrap"
            >
              <span>Alle Aufgaben</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white px-5 py-2 dark:border-white/[0.07] dark:bg-[#131519]">
            {focusTasks.length === 0 ? (
              <div className="py-10 text-center">
                <p className="text-[15px] font-medium text-slate-700 dark:text-[#D5DBE3]">
                  Keine fälligen Aufgaben für heute
                </p>
                <p className="mt-1 text-sm text-slate-500 dark:text-[#78808E]">
                  Nutze das Feld oben oder tippe auf „Neue Aufgabe“, um deinen Tag zu strukturieren.
                </p>
                <button
                  type="button"
                  onClick={() => onOpenNewTask({ dueDate: todayISO })}
                  className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-white/[0.1] dark:text-[#D5DBE3] dark:hover:bg-white/[0.05]"
                >
                  <Plus className="h-4 w-4" />
                  <span>Aufgabe anlegen</span>
                </button>
              </div>
            ) : (
              <AnimatePresence initial={false}>
                {focusTasks.map((task, idx) => (
                  <TaskRow
                    key={task.id}
                    task={task}
                    category={task.categoryId ? categoryMap.get(task.categoryId) : undefined}
                    referenceDateISO={todayISO}
                    onToggle={onToggleTask}
                    onEdit={onEditTask}
                    onDelete={onDeleteTask}
                    showDivider={idx < focusTasks.length - 1}
                  />
                ))}
              </AnimatePresence>
            )}
          </div>
        </section>

        {/* Right: Daily Routines + Category Overview */}
        <div className="space-y-8 lg:col-span-5">
          {/* Recurring Routines */}
          <section>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-[#F2F4F7]">
                Wiederkehrende Routinen
              </h2>
              <span className="font-mono-num text-xs text-slate-500 dark:text-[#8E96A4]">
                {recurringTasks.length} aktiv
              </span>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white px-5 py-2 dark:border-white/[0.07] dark:bg-[#131519]">
              {recurringTasks.length === 0 ? (
                <p className="py-6 text-sm text-slate-500 dark:text-[#78808E]">
                  Noch keine täglichen oder wiederkehrenden Aufgaben angelegt.
                </p>
              ) : (
                recurringTasks.map((task, idx) => {
                  const streak = getRecurringStreak(task);
                  const doneToday = isTaskCompletedOnDate(task, todayISO);
                  return (
                    <div
                      key={task.id}
                      className={`flex items-center justify-between gap-3 py-3 ${
                        idx < recurringTasks.length - 1
                          ? 'border-b border-slate-200/75 dark:border-white/[0.06]'
                          : ''
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onEditTask(task)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <p
                          className={`truncate text-sm font-medium ${
                            doneToday
                              ? 'text-slate-400 line-through dark:text-[#636B78]'
                              : 'text-slate-900 dark:text-[#F2F4F7]'
                          }`}
                        >
                          {task.title}
                        </p>
                        <p className="mt-1 flex items-center gap-2 text-xs text-slate-500 dark:text-[#8E96A4]">
                          <Repeat className="h-3 w-3 shrink-0" aria-hidden="true" />
                          <span>
                            {task.dueTime ? `${task.dueTime} Uhr` : 'Ohne Uhrzeit'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">
                            {streak > 0 ? `${streak} Tage Serie` : 'Bereit'}
                          </span>
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={() => onToggleTask(task.id, todayISO)}
                        className={`min-h-[38px] shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                          doneToday
                            ? 'bg-[#38B28B]/15 text-[#38B28B]'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-white/[0.06] dark:text-[#D5DBE3] dark:hover:bg-white/[0.11]'
                        }`}
                      >
                        {doneToday ? 'Erledigt' : 'Abhaken'}
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </section>

          {/* Categories Progress Overview */}
          <section>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-[#F2F4F7]">
                Kategorien
              </h2>
              <button
                type="button"
                onClick={() => onNavigateView('categories')}
                className="inline-flex min-h-[40px] items-center gap-1.5 text-[13px] font-medium text-[#5E8BFF] transition-colors hover:text-[#4E7CF5] whitespace-nowrap"
              >
                <span>Verwalten</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white px-5 py-2 dark:border-white/[0.07] dark:bg-[#131519]">
              {categoryBreakdown.length === 0 ? (
                <p className="py-6 text-sm text-slate-500 dark:text-[#78808E]">
                  Keine Kategorien vorhanden.
                </p>
              ) : (
                categoryBreakdown.map(({ category, total, open, done }, idx) => {
                  const pct = total > 0 ? Math.round((done / total) * 100) : 0;
                  return (
                    <button
                      key={category.id}
                      type="button"
                      onClick={() => onNavigateView('tasks', category.id)}
                      className={`block w-full py-3.5 text-left transition-opacity hover:opacity-85 ${
                        idx < categoryBreakdown.length - 1
                          ? 'border-b border-slate-200/75 dark:border-white/[0.06]'
                          : ''
                      }`}
                    >
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-medium text-slate-900 dark:text-[#F2F4F7]">
                          {category.name}
                        </span>
                        <span className="font-mono-num text-xs text-slate-500 dark:text-[#8E96A4]">
                          {open} offen · {done} erledigt
                        </span>
                      </div>
                      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-white/[0.06]">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: category.color,
                          }}
                        />
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
