import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Bell, Calendar, Clock, MapPin, Repeat, Trash2, X } from 'lucide-react';
import { TaskInput } from '../store/useTodoStore';
import { Category, Priority, Recurrence, Task } from '../types/todo';
import { addDaysISO, getTodayISO } from '../utils/date';

interface TaskSheetProps {
  open: boolean;
  editingTask: Task | null;
  prefill?: { title?: string; dueDate?: string; categoryId?: string | null };
  categories: Category[];
  onClose: () => void;
  onSave: (input: TaskInput, existingId?: string) => void;
  onDelete?: (id: string) => void;
}

const PRIORITY_OPTIONS: { value: Priority; label: string; activeClass: string }[] = [
  {
    value: 'low',
    label: 'Niedrig',
    activeClass: 'bg-[#3C82A6]/15 text-[#3C82A6] dark:bg-[#6AB3D8]/15 dark:text-[#6AB3D8] ring-1 ring-[#6AB3D8]/40',
  },
  {
    value: 'medium',
    label: 'Mittel',
    activeClass: 'bg-[#E5A93C]/15 text-[#B47612] dark:text-[#E5A93C] ring-1 ring-[#E5A93C]/40',
  },
  {
    value: 'high',
    label: 'Hoch',
    activeClass: 'bg-[#EF6461]/15 text-[#D94B48] dark:text-[#F47B78] ring-1 ring-[#EF6461]/40',
  },
];

const RECURRENCE_OPTIONS: { value: Recurrence; label: string }[] = [
  { value: 'none', label: 'Einmalig' },
  { value: 'daily', label: 'Täglich' },
  { value: 'weekdays', label: 'Werktags (Mo–Fr)' },
  { value: 'weekly', label: 'Wöchentlich' },
  { value: 'monthly', label: 'Monatlich' },
];

export const TaskSheet: React.FC<TaskSheetProps> = ({
  open,
  editingTask,
  prefill,
  categories,
  onClose,
  onSave,
  onDelete,
}) => {
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [priority, setPriority] = useState<Priority>('medium');
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [dueDate, setDueDate] = useState<string>('');
  const [dueTime, setDueTime] = useState<string>('');
  const [location, setLocation] = useState<string>('');
  const [recurrence, setRecurrence] = useState<Recurrence>('none');
  const [reminderEnabled, setReminderEnabled] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!open) return;
    setConfirmDelete(false);
    if (editingTask) {
      setTitle(editingTask.title);
      setNotes(editingTask.notes);
      setPriority(editingTask.priority);
      setCategoryId(editingTask.categoryId);
      setDueDate(editingTask.dueDate ?? '');
      setDueTime(editingTask.dueTime ?? '');
      setLocation(editingTask.location ?? '');
      setRecurrence(editingTask.recurrence);
      setReminderEnabled(editingTask.reminderEnabled);
    } else {
      setTitle(prefill?.title ?? '');
      setNotes('');
      setPriority('medium');
      setCategoryId(prefill?.categoryId ?? null);
      setDueDate(prefill?.dueDate ?? getTodayISO());
      setDueTime('');
      setLocation('');
      setRecurrence('none');
      setReminderEnabled(false);
    }
  }, [open, editingTask, prefill]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onSave(
      {
        title,
        notes,
        priority,
        categoryId,
        dueDate: dueDate || null,
        dueTime: dueTime || null,
        location,
        recurrence,
        reminderEnabled: Boolean(dueTime) && reminderEnabled,
      },
      editingTask?.id
    );
    onClose();
  };

  const todayISO = getTodayISO();
  const tomorrowISO = addDaysISO(todayISO, 1);
  const nextWeekISO = addDaysISO(todayISO, 7);

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="task-sheet-title"
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
          />

          {/* Bottom Sheet / Modal Container */}
          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.98 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 flex max-h-[90dvh] w-full flex-col overflow-hidden rounded-t-3xl border border-slate-200 bg-white dark:border-white/[0.08] dark:bg-[#131519] sm:max-w-lg sm:rounded-2xl"
          >
            {/* Mobile grab handle */}
            <div className="mx-auto mt-2.5 h-1.5 w-10 shrink-0 rounded-full bg-slate-200 dark:bg-white/[0.14] sm:hidden" />

            {/* Sheet Header */}
            <div className="flex shrink-0 items-center justify-between border-b border-slate-200/75 px-5 py-3.5 dark:border-white/[0.06]">
              <h2
                id="task-sheet-title"
                className="font-display text-base font-semibold text-slate-900 dark:text-[#F2F4F7]"
              >
                {editingTask ? 'Aufgabe bearbeiten' : 'Neue Aufgabe'}
              </h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="Schließen"
                className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-white/[0.06] dark:hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Scrollable Body */}
            <form id="task-editor-form" onSubmit={handleSubmit} className="flex-1 space-y-5 overflow-y-auto overscroll-contain px-5 py-5">
              {/* Title */}
              <div>
                <label
                  htmlFor="task-title-input"
                  className="block text-xs font-medium text-slate-500 dark:text-[#8E96A4]"
                >
                  Titel
                </label>
                <input
                  id="task-title-input"
                  type="text"
                  required
                  autoFocus
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Was möchtest du erledigen?"
                  className="mt-1.5 min-h-[46px] w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 text-[15px] font-medium text-slate-900 placeholder:text-slate-400 focus:border-[#5E8BFF] focus:bg-white focus:outline-none dark:border-white/[0.08] dark:bg-[#0E1014] dark:text-[#F2F4F7] dark:placeholder:text-[#636B78] dark:focus:bg-[#11141B]"
                />
              </div>

              {/* Notes */}
              <div>
                <label
                  htmlFor="task-notes-input"
                  className="block text-xs font-medium text-slate-500 dark:text-[#8E96A4]"
                >
                  Notizen (optional)
                </label>
                <textarea
                  id="task-notes-input"
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Details, Einkaufsliste oder Gedanken zu dieser Aufgabe…"
                  className="mt-1.5 w-full resize-none rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-[#5E8BFF] focus:bg-white focus:outline-none dark:border-white/[0.08] dark:bg-[#0E1014] dark:text-[#F2F4F7] dark:placeholder:text-[#636B78] dark:focus:bg-[#11141B]"
                />
              </div>

              {/* Priority */}
              <div>
                <span className="block text-xs font-medium text-slate-500 dark:text-[#8E96A4]">
                  Priorität
                </span>
                <div className="mt-1.5 grid grid-cols-3 gap-2">
                  {PRIORITY_OPTIONS.map((opt) => {
                    const active = priority === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setPriority(opt.value)}
                        className={`min-h-[44px] rounded-xl text-sm font-medium transition-colors ${
                          active
                            ? opt.activeClass
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80 dark:bg-[#1A1D24] dark:text-[#9BA3B0] dark:hover:bg-[#222630]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Category */}
              <div>
                <span className="block text-xs font-medium text-slate-500 dark:text-[#8E96A4]">
                  Kategorie
                </span>
                <div className="mt-1.5 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setCategoryId(null)}
                    className={`min-h-[40px] rounded-xl px-3.5 text-xs font-medium transition-colors whitespace-nowrap ${
                      categoryId === null
                        ? 'bg-slate-900 text-white dark:bg-[#5E8BFF] dark:text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80 dark:bg-[#1A1D24] dark:text-[#9BA3B0] dark:hover:bg-[#222630]'
                    }`}
                  >
                    Ohne
                  </button>
                  {categories.map((cat) => {
                    const active = categoryId === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setCategoryId(cat.id)}
                        className={`inline-flex min-h-[40px] items-center gap-2 rounded-xl px-3.5 text-xs font-medium transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-slate-900 text-white dark:bg-white/[0.14] dark:text-white ring-1 ring-inset ring-white/20'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80 dark:bg-[#1A1D24] dark:text-[#9BA3B0] dark:hover:bg-[#222630]'
                        }`}
                      >
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: cat.color }}
                          aria-hidden="true"
                        />
                        {cat.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Due Date & Time */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-[#8E96A4]">
                    <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                    Fälligkeit & Uhrzeit
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setDueDate(todayISO)}
                      className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                        dueDate === todayISO
                          ? 'bg-[#5E8BFF]/15 text-[#5E8BFF]'
                          : 'text-slate-500 hover:bg-slate-100 dark:text-[#8E96A4] dark:hover:bg-white/[0.06]'
                      }`}
                    >
                      Heute
                    </button>
                    <button
                      type="button"
                      onClick={() => setDueDate(tomorrowISO)}
                      className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                        dueDate === tomorrowISO
                          ? 'bg-[#5E8BFF]/15 text-[#5E8BFF]'
                          : 'text-slate-500 hover:bg-slate-100 dark:text-[#8E96A4] dark:hover:bg-white/[0.06]'
                      }`}
                    >
                      Morgen
                    </button>
                    <button
                      type="button"
                      onClick={() => setDueDate(nextWeekISO)}
                      className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                        dueDate === nextWeekISO
                          ? 'bg-[#5E8BFF]/15 text-[#5E8BFF]'
                          : 'text-slate-500 hover:bg-slate-100 dark:text-[#8E96A4] dark:hover:bg-white/[0.06]'
                      }`}
                    >
                      +7 Tage
                    </button>
                    {(dueDate || dueTime) && (
                      <button
                        type="button"
                        onClick={() => {
                          setDueDate('');
                          setDueTime('');
                          setReminderEnabled(false);
                        }}
                        className="rounded-lg px-2 py-1 text-xs font-medium text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:text-[#6B7380] dark:hover:bg-white/[0.06] dark:hover:text-[#D5DBE3]"
                      >
                        Leeren
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    aria-label="Fälligkeitsdatum"
                    className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-sm text-slate-900 focus:border-[#5E8BFF] focus:outline-none dark:border-white/[0.08] dark:bg-[#0E1014] dark:text-[#F2F4F7] font-mono-num"
                  />
                  <div className="relative flex items-center">
                    <Clock
                      className="pointer-events-none absolute left-3 h-4 w-4 text-slate-400 dark:text-[#636B78]"
                      aria-hidden="true"
                    />
                    <input
                      type="time"
                      value={dueTime}
                      onChange={(e) => {
                        setDueTime(e.target.value);
                        if (e.target.value && !reminderEnabled) {
                          setReminderEnabled(true);
                        }
                      }}
                      aria-label="Uhrzeit"
                      className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-9 pr-3 text-sm text-slate-900 focus:border-[#5E8BFF] focus:outline-none dark:border-white/[0.08] dark:bg-[#0E1014] dark:text-[#F2F4F7] font-mono-num"
                    />
                  </div>
                </div>
              </div>

              {/* Location ("Wo") */}
              <div>
                <label
                  htmlFor="task-location-input"
                  className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-[#8E96A4]"
                >
                  <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                  Ort / Wo (optional)
                </label>
                <input
                  id="task-location-input"
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="z. B. Innenstadt, Fitnessstudio, Büro, Zuhause…"
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#5E8BFF] focus:bg-white focus:outline-none dark:border-white/[0.08] dark:bg-[#0E1014] dark:text-[#F2F4F7] dark:placeholder:text-[#636B78] dark:focus:bg-[#11141B]"
                />
              </div>

              {/* Recurrence */}
              <div>
                <label
                  htmlFor="task-recurrence-select"
                  className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-[#8E96A4]"
                >
                  <Repeat className="h-3.5 w-3.5" aria-hidden="true" />
                  Wiederholung
                </label>
                <select
                  id="task-recurrence-select"
                  value={recurrence}
                  onChange={(e) => setRecurrence(e.target.value as Recurrence)}
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-sm text-slate-900 focus:border-[#5E8BFF] focus:outline-none dark:border-white/[0.08] dark:bg-[#0E1014] dark:text-[#F2F4F7]"
                >
                  {RECURRENCE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Local Reminder Toggle */}
              <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 px-3.5 py-3 dark:border-white/[0.07]">
                <div className="flex items-center gap-2.5">
                  <Bell className="h-4 w-4 text-slate-500 dark:text-[#8E96A4]" aria-hidden="true" />
                  <div>
                    <p className="text-sm font-medium text-slate-900 dark:text-[#F2F4F7]">
                      Lokale Erinnerung
                    </p>
                    <p className="text-xs text-slate-500 dark:text-[#78808E]">
                      {dueTime
                        ? `Erinnert um ${dueTime} Uhr direkt auf deinem Gerät`
                        : 'Wähle oben eine Uhrzeit für eine Erinnerung'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={Boolean(dueTime) && reminderEnabled}
                  disabled={!dueTime}
                  onClick={() => setReminderEnabled((v) => !v)}
                  className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors disabled:opacity-35 ${
                    dueTime && reminderEnabled
                      ? 'bg-[#5E8BFF]'
                      : 'bg-slate-200 dark:bg-white/[0.14]'
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${
                      dueTime && reminderEnabled ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
            </form>

            {/* Sticky Bottom Footer */}
            <div className="flex items-center justify-between gap-3 border-t border-slate-200/75 px-5 py-3.5 pb-safe dark:border-white/[0.06]">
              {editingTask && onDelete ? (
                confirmDelete ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onDelete(editingTask.id);
                        onClose();
                      }}
                      className="min-h-[44px] rounded-xl bg-[#EF6461] px-3.5 text-xs font-medium text-white hover:bg-[#DC524F] whitespace-nowrap"
                    >
                      Endgültig löschen
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="min-h-[44px] rounded-xl px-2.5 text-xs font-medium text-slate-500 dark:text-[#8E96A4]"
                    >
                      Abbrechen
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    aria-label="Aufgabe löschen"
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3 text-sm font-medium text-[#EF6461] transition-colors hover:bg-red-500/10"
                  >
                    <Trash2 className="h-4 w-4" />
                    <span>Löschen</span>
                  </button>
                )
              ) : (
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[44px] rounded-xl px-4 text-sm font-medium text-slate-500 hover:bg-slate-100 dark:text-[#8E96A4] dark:hover:bg-white/[0.06]"
                >
                  Abbrechen
                </button>
              )}

              <button
                type="submit"
                form="task-editor-form"
                disabled={!title.trim()}
                className="min-h-[44px] flex-1 rounded-xl bg-[#5E8BFF] px-5 text-sm font-medium text-white transition-all hover:bg-[#4E7CF5] active:scale-[0.98] disabled:opacity-40 sm:flex-none"
              >
                {editingTask ? 'Änderungen speichern' : 'Aufgabe speichern'}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
