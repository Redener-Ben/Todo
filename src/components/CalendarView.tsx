import React, { useMemo, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { Category, Task } from '../types/todo';
import {
  formatLongDateDE,
  formatMonthYearDE,
  getMonthGrid,
  getPriorityWeight,
  getTodayISO,
  isTaskCompletedOnDate,
  isTaskScheduledOnDate,
  parseISODate,
} from '../utils/date';
import { TaskRow } from './TaskRow';

interface CalendarViewProps {
  tasks: Task[];
  categories: Category[];
  onToggleTask: (id: string, dateISO: string) => void;
  onEditTask: (task: Task) => void;
  onDeleteTask: (id: string) => void;
  onOpenNewTask: (prefill: { dueDate: string }) => void;
}

const WEEKDAYS_DE = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

export const CalendarView: React.FC<CalendarViewProps> = ({
  tasks,
  categories,
  onToggleTask,
  onEditTask,
  onDeleteTask,
  onOpenNewTask,
}) => {
  const todayISO = getTodayISO();
  const initialDate = parseISODate(todayISO);

  const [viewYear, setViewYear] = useState(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialDate.getMonth());
  const [selectedISO, setSelectedISO] = useState(todayISO);

  const categoryMap = useMemo(() => {
    const map = new Map<string, Category>();
    for (const c of categories) map.set(c.id, c);
    return map;
  }, [categories]);

  const monthCells = useMemo(
    () => getMonthGrid(viewYear, viewMonth),
    [viewYear, viewMonth]
  );

  // Map each visible day ISO to its task summary (open count & completed count)
  const dayStatsMap = useMemo(() => {
    const stats = new Map<string, { total: number; open: number; hasHigh: boolean }>();
    for (const cell of monthCells) {
      let total = 0;
      let open = 0;
      let hasHigh = false;
      for (const task of tasks) {
        if (isTaskScheduledOnDate(task, cell.iso)) {
          total += 1;
          const done = isTaskCompletedOnDate(task, cell.iso);
          if (!done) {
            open += 1;
            if (task.priority === 'high') hasHigh = true;
          }
        }
      }
      if (total > 0) {
        stats.set(cell.iso, { total, open, hasHigh });
      }
    }
    return stats;
  }, [monthCells, tasks]);

  const selectedDayTasks = useMemo(() => {
    return tasks
      .filter((t) => isTaskScheduledOnDate(t, selectedISO))
      .sort((a, b) => {
        const aDone = isTaskCompletedOnDate(a, selectedISO) ? 1 : 0;
        const bDone = isTaskCompletedOnDate(b, selectedISO) ? 1 : 0;
        if (aDone !== bDone) return aDone - bDone;
        const timeDiff = (a.dueTime ?? '99:99').localeCompare(b.dueTime ?? '99:99');
        if (timeDiff !== 0) return timeDiff;
        return getPriorityWeight(b.priority) - getPriorityWeight(a.priority);
      });
  }, [tasks, selectedISO]);

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const jumpToToday = () => {
    const dt = parseISODate(todayISO);
    setViewYear(dt.getFullYear());
    setViewMonth(dt.getMonth());
    setSelectedISO(todayISO);
  };

  const selectedDateLabel = formatLongDateDE(parseISODate(selectedISO));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-[26px] font-semibold tracking-tight text-slate-900 dark:text-[#F5F7FA] sm:text-[30px]">
            Kalender
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-[#8E96A4]">
            Termine, Fristen und wiederkehrende Aufgaben im Überblick
          </p>
        </div>

        <button
          type="button"
          onClick={jumpToToday}
          className="min-h-[42px] rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-white/[0.08] dark:text-[#D5DBE3] dark:hover:bg-white/[0.05] whitespace-nowrap"
        >
          Zu Heute springen
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Month Grid */}
        <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-white/[0.07] dark:bg-[#131519] sm:p-5 lg:col-span-7">
          {/* Month Controls */}
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-base font-semibold capitalize text-slate-900 dark:text-[#F2F4F7] sm:text-lg">
              {formatMonthYearDE(viewYear, viewMonth)}
            </h2>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={goPrevMonth}
                aria-label="Vorheriger Monat"
                className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-600 transition-colors hover:bg-slate-100 dark:text-[#9BA3B0] dark:hover:bg-white/[0.06] dark:hover:text-white"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={goNextMonth}
                aria-label="Nächster Monat"
                className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-600 transition-colors hover:bg-slate-100 dark:text-[#9BA3B0] dark:hover:bg-white/[0.06] dark:hover:text-white"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </div>
          </div>

          {/* Weekday Headers */}
          <div className="mb-2 grid grid-cols-7 text-center">
            {WEEKDAYS_DE.map((day) => (
              <div
                key={day}
                className="py-1 text-xs font-medium text-slate-400 dark:text-[#6B7380]"
              >
                {day}
              </div>
            ))}
          </div>

          {/* 42-Cell Month Grid */}
          <div className="grid grid-cols-7 gap-1">
            {monthCells.map((cell) => {
              const info = dayStatsMap.get(cell.iso);
              const isSelected = cell.iso === selectedISO;

              return (
                <button
                  key={cell.iso}
                  type="button"
                  onClick={() => {
                    setSelectedISO(cell.iso);
                    if (!cell.inCurrentMonth) {
                      const dt = parseISODate(cell.iso);
                      setViewYear(dt.getFullYear());
                      setViewMonth(dt.getMonth());
                    }
                  }}
                  aria-label={`${formatLongDateDE(parseISODate(cell.iso))}${
                    info ? `, ${info.total} Aufgaben` : ''
                  }`}
                  aria-pressed={isSelected}
                  className={`relative flex min-h-[48px] flex-col items-center justify-center rounded-xl transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5E8BFF] sm:min-h-[54px] ${
                    isSelected
                      ? 'bg-[#5E8BFF] text-white'
                      : cell.isToday
                      ? 'bg-slate-100 text-slate-900 ring-1 ring-inset ring-[#5E8BFF]/60 dark:bg-white/[0.06] dark:text-white'
                      : cell.inCurrentMonth
                      ? 'text-slate-800 hover:bg-slate-100/80 dark:text-[#E2E6EC] dark:hover:bg-white/[0.05]'
                      : 'text-slate-300 hover:bg-slate-50 dark:text-[#454C57] dark:hover:bg-white/[0.03]'
                  }`}
                >
                  <span className="font-mono-num text-[13.5px] font-medium leading-none">
                    {cell.day}
                  </span>

                  {/* Subtle horizontal activity bar instead of cluttered dots */}
                  <div className="mt-1.5 flex h-1.5 items-center justify-center">
                    {info && (
                      <span
                        className={`h-1 rounded-full transition-all ${
                          isSelected
                            ? 'w-4 bg-white/90'
                            : info.open === 0
                            ? 'w-3 bg-[#38B28B]/80'
                            : info.hasHigh
                            ? 'w-4 bg-[#EF6461]'
                            : 'w-3.5 bg-[#5E8BFF]'
                        }`}
                      />
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Selected Day Agenda */}
        <section className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/[0.07] dark:bg-[#131519] lg:col-span-5">
          <div className="flex items-start justify-between gap-3 border-b border-slate-200/75 pb-4 dark:border-white/[0.06]">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-[#8E96A4]">
                Ausgewählter Tag
              </p>
              <h2 className="mt-0.5 font-display text-lg font-semibold text-slate-900 dark:text-[#F2F4F7]">
                {selectedDateLabel}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onOpenNewTask({ dueDate: selectedISO })}
              className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl bg-[#5E8BFF] px-3 py-2 text-xs font-medium text-white transition-colors hover:bg-[#4E7CF5] whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Hinzufügen</span>
            </button>
          </div>

          <div className="mt-2 flex-1">
            {selectedDayTasks.length === 0 ? (
              <div className="py-10 text-center">
                <p className="text-sm font-medium text-slate-700 dark:text-[#C5CCD6]">
                  Keine Aufgaben für diesen Tag
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-[#78808E]">
                  Tippe auf „Hinzufügen“, um eine Aufgabe direkt für dieses Datum zu planen.
                </p>
              </div>
            ) : (
              <AnimatePresence initial={false}>
                {selectedDayTasks.map((task, idx) => (
                  <TaskRow
                    key={`${task.id}-${selectedISO}`}
                    task={task}
                    category={task.categoryId ? categoryMap.get(task.categoryId) : undefined}
                    referenceDateISO={selectedISO}
                    onToggle={onToggleTask}
                    onEdit={onEditTask}
                    onDelete={onDeleteTask}
                    showDivider={idx < selectedDayTasks.length - 1}
                  />
                ))}
              </AnimatePresence>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
