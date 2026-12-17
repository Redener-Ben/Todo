import React from 'react';
import { motion } from 'framer-motion';
import { Bell, Check, ChevronRight, MapPin, Repeat, StickyNote, Trash2 } from 'lucide-react';
import { Category, Task } from '../types/todo';
import {
  formatRelativeDateDE,
  getPriorityLabelDE,
  getRecurrenceShortDE,
  getTodayISO,
  isTaskCompletedOnDate,
  isTaskOverdue,
} from '../utils/date';

interface TaskRowProps {
  task: Task;
  category?: Category;
  referenceDateISO?: string;
  onToggle: (id: string, dateISO: string) => void;
  onEdit: (task: Task) => void;
  onDelete: (id: string) => void;
  showDivider?: boolean;
}

const PRIORITY_TEXT_STYLES = {
  high: 'text-[#EF6461] dark:text-[#F47B78]',
  medium: 'text-[#C4821B] dark:text-[#E5A93C]',
  low: 'text-[#3C82A6] dark:text-[#6AB3D8]',
};

const PRIORITY_RING_STYLES = {
  high: 'border-[#EF6461]/70 hover:border-[#EF6461]',
  medium: 'border-[#E5A93C]/70 hover:border-[#E5A93C]',
  low: 'border-slate-400/70 dark:border-slate-500/70 hover:border-[#5E8BFF]',
};

export const TaskRow: React.FC<TaskRowProps> = ({
  task,
  category,
  referenceDateISO = getTodayISO(),
  onToggle,
  onEdit,
  onDelete,
  showDivider = true,
}) => {
  const isCompleted = isTaskCompletedOnDate(task, referenceDateISO);
  const overdue = !isCompleted && referenceDateISO === getTodayISO() && isTaskOverdue(task);
  const recurrenceLabel = getRecurrenceShortDE(task.recurrence);

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -4 }}
      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
      className={`group relative flex items-start gap-2 py-3 transition-colors ${
        showDivider ? 'border-b border-slate-200/75 dark:border-white/[0.06]' : ''
      }`}
    >
      {/* 44x44px touch-friendly checkbox button */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onToggle(task.id, referenceDateISO);
        }}
        aria-label={
          isCompleted
            ? `"${task.title}" als offen markieren`
            : `"${task.title}" als erledigt markieren`
        }
        aria-pressed={isCompleted}
        className="-ml-2 -mt-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5E8BFF]"
      >
        <motion.span
          animate={{ scale: isCompleted ? [1, 1.14, 1] : 1 }}
          transition={{ duration: 0.2 }}
          className={`flex h-[22px] w-[22px] items-center justify-center rounded-full border-[1.75px] transition-colors ${
            isCompleted
              ? 'border-[#5E8BFF] bg-[#5E8BFF] text-white'
              : `bg-transparent ${PRIORITY_RING_STYLES[task.priority]}`
          }`}
        >
          {isCompleted && <Check className="h-3.5 w-3.5 stroke-[2.8]" />}
        </motion.span>
      </button>

      {/* Main clickable task body */}
      <button
        type="button"
        onClick={() => onEdit(task)}
        className="flex min-w-0 flex-1 flex-col items-start text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5E8BFF] rounded-lg py-0.5"
      >
        <span
          className={`w-full text-[15px] font-medium leading-snug transition-colors ${
            isCompleted
              ? 'text-slate-400 line-through dark:text-[#636B78]'
              : 'text-slate-900 dark:text-[#F2F4F7]'
          }`}
        >
          {task.title}
        </span>

        {/* Unboxed clean metadata line separated by typographic middle dots */}
        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12.5px] leading-none text-slate-500 dark:text-[#8E96A4]">
          {category && (
            <span className="font-medium" style={{ color: category.color }}>
              {category.name}
            </span>
          )}

          {(task.dueDate || task.dueTime) && (
            <>
              {category && <span aria-hidden="true" className="opacity-45">·</span>}
              <span
                className={`tabular-nums ${
                  overdue ? 'font-medium text-[#EF6461] dark:text-[#F47B78]' : ''
                }`}
              >
                {overdue ? 'Überfällig · ' : ''}
                {formatRelativeDateDE(task.dueDate, task.dueTime)}
              </span>
            </>
          )}

          {task.location && (
            <>
              {(category || task.dueDate || task.dueTime) && (
                <span aria-hidden="true" className="opacity-45">·</span>
              )}
              <span className="inline-flex items-center gap-1 text-slate-600 dark:text-[#A3ACB9]">
                <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
                {task.location}
              </span>
            </>
          )}

          {(category || task.dueDate || task.dueTime || task.location) && (
            <span aria-hidden="true" className="opacity-45">·</span>
          )}
          <span className={`font-medium ${PRIORITY_TEXT_STYLES[task.priority]}`}>
            Priorität {getPriorityLabelDE(task.priority)}
          </span>

          {recurrenceLabel && (
            <>
              <span aria-hidden="true" className="opacity-45">·</span>
              <span className="inline-flex items-center gap-1 text-slate-600 dark:text-[#A3ACB9]">
                <Repeat className="h-3 w-3 shrink-0" aria-hidden="true" />
                {recurrenceLabel}
              </span>
            </>
          )}

          {task.reminderEnabled && task.dueTime && (
            <>
              <span aria-hidden="true" className="opacity-45">·</span>
              <span
                className="inline-flex items-center gap-1 text-slate-600 dark:text-[#A3ACB9]"
                title="Lokale Erinnerung aktiv"
              >
                <Bell className="h-3 w-3 shrink-0" aria-hidden="true" />
                Erinnerung
              </span>
            </>
          )}
        </div>

        {task.notes && (
          <p className="mt-1.5 flex w-full items-center gap-1.5 text-[13px] text-slate-500 dark:text-[#78808E]">
            <StickyNote className="h-3.5 w-3.5 shrink-0 opacity-70" aria-hidden="true" />
            <span className="truncate">{task.notes}</span>
          </p>
        )}
      </button>

      {/* Subtle right actions: desktop quick delete + touch chevron */}
      <div className="flex shrink-0 items-center self-center">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onDelete(task.id);
          }}
          aria-label={`"${task.title}" löschen`}
          className="hidden h-10 w-10 items-center justify-center rounded-xl text-slate-400 opacity-0 transition-all hover:bg-red-500/10 hover:text-[#EF6461] focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5E8BFF] group-hover:opacity-100 sm:flex"
        >
          <Trash2 className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => onEdit(task)}
          aria-label={`"${task.title}" bearbeiten`}
          className="flex h-11 w-9 items-center justify-center rounded-xl text-slate-400 transition-colors hover:text-slate-700 dark:text-[#5B6370] dark:hover:text-[#A3ACB9]"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </motion.div>
  );
};
