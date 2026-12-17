import React, { useMemo, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { ArrowUpDown, Plus, Search, Sparkles, Trash2, X } from 'lucide-react';
import { Category, Priority, SortOption, StatusFilter, Task } from '../types/todo';
import {
  getPriorityWeight,
  getTodayISO,
  isTaskCompletedOnDate,
  isTaskOverdue,
  isTaskScheduledOnDate,
} from '../utils/date';
import { TaskRow } from './TaskRow';

interface TasksViewProps {
  tasks: Task[];
  categories: Category[];
  initialCategoryId?: string | null;
  onToggleTask: (id: string, dateISO: string) => void;
  onEditTask: (task: Task) => void;
  onDeleteTask: (id: string) => void;
  onClearCompleted: () => void;
  onOpenNewTask: (prefill?: { categoryId?: string | null }) => void;
  onOpenSmartImport: () => void;
}

const STATUS_TABS: { id: StatusFilter; label: string }[] = [
  { id: 'all', label: 'Alle' },
  { id: 'open', label: 'Offen' },
  { id: 'today', label: 'Heute' },
  { id: 'overdue', label: 'Überfällig' },
  { id: 'recurring', label: 'Wiederkehrend' },
  { id: 'completed', label: 'Erledigt' },
];

const PRIORITY_FILTERS: { id: Priority | 'all'; label: string }[] = [
  { id: 'all', label: 'Alle Prioritäten' },
  { id: 'high', label: 'Hoch' },
  { id: 'medium', label: 'Mittel' },
  { id: 'low', label: 'Niedrig' },
];

export const TasksView: React.FC<TasksViewProps> = ({
  tasks,
  categories,
  initialCategoryId = null,
  onToggleTask,
  onEditTask,
  onDeleteTask,
  onClearCompleted,
  onOpenNewTask,
  onOpenSmartImport,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>(initialCategoryId ?? 'all');
  const [priorityFilter, setPriorityFilter] = useState<Priority | 'all'>('all');
  const [sortBy, setSortBy] = useState<SortOption>('dueDate');

  // Sync external navigation into a specific category
  React.useEffect(() => {
    if (initialCategoryId !== undefined) {
      setCategoryFilter(initialCategoryId ?? 'all');
    }
  }, [initialCategoryId]);

  const todayISO = getTodayISO();

  const categoryMap = useMemo(() => {
    const map = new Map<string, Category>();
    for (const c of categories) map.set(c.id, c);
    return map;
  }, [categories]);

  const completedOneTimeCount = useMemo(
    () => tasks.filter((t) => t.recurrence === 'none' && t.completed).length,
    [tasks]
  );

  const filteredTasks = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return tasks
      .filter((task) => {
        const doneToday = isTaskCompletedOnDate(task, todayISO);
        if (statusFilter === 'open' && doneToday) return false;
        if (statusFilter === 'completed' && !doneToday) return false;
        if (statusFilter === 'today' && !isTaskScheduledOnDate(task, todayISO)) return false;
        if (statusFilter === 'overdue' && !isTaskOverdue(task)) return false;
        if (statusFilter === 'recurring' && task.recurrence === 'none') return false;

        if (categoryFilter === 'none' && task.categoryId !== null) return false;
        if (categoryFilter !== 'all' && categoryFilter !== 'none' && task.categoryId !== categoryFilter) {
          return false;
        }

        if (priorityFilter !== 'all' && task.priority !== priorityFilter) return false;

        if (query) {
          const catName = task.categoryId ? categoryMap.get(task.categoryId)?.name.toLowerCase() ?? '' : '';
          const matchTitle = task.title.toLowerCase().includes(query);
          const matchNotes = task.notes.toLowerCase().includes(query);
          const matchLoc = task.location.toLowerCase().includes(query);
          const matchCat = catName.includes(query);
          if (!matchTitle && !matchNotes && !matchLoc && !matchCat) return false;
        }

        return true;
      })
      .sort((a, b) => {
        // Keep open tasks above completed ones unless explicitly viewing completed
        if (statusFilter !== 'completed') {
          const aDone = isTaskCompletedOnDate(a, todayISO) ? 1 : 0;
          const bDone = isTaskCompletedOnDate(b, todayISO) ? 1 : 0;
          if (aDone !== bDone) return aDone - bDone;
        }

        switch (sortBy) {
          case 'priority': {
            const pDiff = getPriorityWeight(b.priority) - getPriorityWeight(a.priority);
            if (pDiff !== 0) return pDiff;
            return (a.dueDate ?? '9999-99-99').localeCompare(b.dueDate ?? '9999-99-99');
          }
          case 'dueDate': {
            const aKey = `${a.dueDate ?? '9999-99-99'}T${a.dueTime ?? '99:99'}`;
            const bKey = `${b.dueDate ?? '9999-99-99'}T${b.dueTime ?? '99:99'}`;
            const dateDiff = aKey.localeCompare(bKey);
            if (dateDiff !== 0) return dateDiff;
            return getPriorityWeight(b.priority) - getPriorityWeight(a.priority);
          }
          case 'title':
            return a.title.localeCompare(b.title, 'de');
          case 'createdAt':
          default:
            return b.createdAt.localeCompare(a.createdAt);
        }
      });
  }, [tasks, searchQuery, statusFilter, categoryFilter, priorityFilter, sortBy, categoryMap, todayISO]);

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    statusFilter !== 'all' ||
    categoryFilter !== 'all' ||
    priorityFilter !== 'all';

  const resetFilters = () => {
    setSearchQuery('');
    setStatusFilter('all');
    setCategoryFilter('all');
    setPriorityFilter('all');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-[26px] font-semibold tracking-tight text-slate-900 dark:text-[#F5F7FA] sm:text-[30px]">
            Aufgaben
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-[#8E96A4] tabular-nums">
            {filteredTasks.length} {filteredTasks.length === 1 ? 'Aufgabe' : 'Aufgaben'} angezeigt
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenSmartImport}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-white/[0.08] dark:bg-[#131519] dark:text-[#D5DBE3] dark:hover:bg-[#1B1F27] whitespace-nowrap"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#5E8BFF]" />
            <span>KI-Textimport</span>
          </button>
          {completedOneTimeCount > 0 && (
            <button
              type="button"
              onClick={onClearCompleted}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 dark:border-white/[0.08] dark:text-[#9BA3B0] dark:hover:bg-white/[0.05] whitespace-nowrap"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Erledigte bereinigen ({completedOneTimeCount})</span>
            </button>
          )}
          <button
            type="button"
            onClick={() =>
              onOpenNewTask({
                categoryId:
                  categoryFilter !== 'all' && categoryFilter !== 'none' ? categoryFilter : null,
              })
            }
            className="hidden min-h-[42px] items-center gap-2 rounded-xl bg-[#5E8BFF] px-4 py-2 text-sm font-medium text-white transition-all hover:bg-[#4E7CF5] active:scale-[0.98] whitespace-nowrap sm:inline-flex"
          >
            <Plus className="h-4 w-4" />
            <span>Neue Aufgabe</span>
          </button>
        </div>
      </div>

      {/* Search Bar */}
      <div className="relative flex items-center rounded-2xl border border-slate-200 bg-white px-3.5 transition-colors focus-within:border-[#5E8BFF]/60 dark:border-white/[0.08] dark:bg-[#131519]">
        <Search className="h-4 w-4 shrink-0 text-slate-400 dark:text-[#636B78]" aria-hidden="true" />
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Nach Titel, Ort, Notiz oder Kategorie suchen…"
          aria-label="Aufgaben durchsuchen"
          className="min-h-[46px] w-full bg-transparent px-3 text-[15px] text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-[#F2F4F7] dark:placeholder:text-[#636B78]"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            aria-label="Suche leeren"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-white/[0.06]"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Interactive Status Segmented Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {STATUS_TABS.map((tab) => {
          const active = statusFilter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`min-h-[40px] shrink-0 rounded-xl px-3.5 py-2 text-[13px] font-medium transition-colors whitespace-nowrap ${
                active
                  ? 'bg-slate-900 text-white dark:bg-[#5E8BFF] dark:text-white'
                  : 'bg-slate-100/90 text-slate-600 hover:bg-slate-200/80 dark:bg-[#16191F] dark:text-[#9BA3B0] dark:hover:bg-[#1E222A] dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Category, Priority & Sort Controls */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <label className="flex flex-col gap-1">
          <span className="text-xs font-medium text-slate-500 dark:text-[#8E96A4]">Kategorie</span>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-[#5E8BFF] focus:outline-none dark:border-white/[0.08] dark:bg-[#131519] dark:text-[#F2F4F7]"
          >
            <option value="all">Alle Kategorien</option>
            <option value="none">Ohne Kategorie</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-xs font-medium text-slate-500 dark:text-[#8E96A4]">Priorität</span>
          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value as Priority | 'all')}
            className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-[#5E8BFF] focus:outline-none dark:border-white/[0.08] dark:bg-[#131519] dark:text-[#F2F4F7]"
          >
            {PRIORITY_FILTERS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1">
          <span className="flex items-center gap-1 text-xs font-medium text-slate-500 dark:text-[#8E96A4]">
            <ArrowUpDown className="h-3 w-3" aria-hidden="true" />
            Sortierung
          </span>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-[#5E8BFF] focus:outline-none dark:border-white/[0.08] dark:bg-[#131519] dark:text-[#F2F4F7]"
          >
            <option value="dueDate">Nach Fälligkeit</option>
            <option value="priority">Nach Priorität</option>
            <option value="createdAt">Zuletzt erstellt</option>
            <option value="title">Alphabetisch (A–Z)</option>
          </select>
        </label>
      </div>

      {/* Task List */}
      <div className="rounded-2xl border border-slate-200 bg-white px-5 py-2 dark:border-white/[0.07] dark:bg-[#131519]">
        {filteredTasks.length === 0 ? (
          <div className="py-12 text-center">
            <p className="text-[15px] font-medium text-slate-800 dark:text-[#E2E6EC]">
              {hasActiveFilters
                ? 'Keine passenden Aufgaben gefunden'
                : 'Noch keine Aufgaben vorhanden'}
            </p>
            <p className="mt-1 text-sm text-slate-500 dark:text-[#78808E]">
              {hasActiveFilters
                ? 'Passe deine Filter oder deinen Suchbegriff an.'
                : 'Erstelle deine erste Aufgabe – alles wird dauerhaft lokal gespeichert.'}
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="min-h-[44px] rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-white/[0.1] dark:text-[#D5DBE3] dark:hover:bg-white/[0.05]"
                >
                  Filter zurücksetzen
                </button>
              )}
              <button
                type="button"
                onClick={() => onOpenNewTask()}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#5E8BFF] px-4 py-2 text-sm font-medium text-white hover:bg-[#4E7CF5]"
              >
                <Plus className="h-4 w-4" />
                <span>Neue Aufgabe</span>
              </button>
            </div>
          </div>
        ) : (
          <AnimatePresence initial={false}>
            {filteredTasks.map((task, idx) => (
              <TaskRow
                key={task.id}
                task={task}
                category={task.categoryId ? categoryMap.get(task.categoryId) : undefined}
                referenceDateISO={todayISO}
                onToggle={onToggleTask}
                onEdit={onEditTask}
                onDelete={onDeleteTask}
                showDivider={idx < filteredTasks.length - 1}
              />
            ))}
          </AnimatePresence>
        )}
      </div>
    </div>
  );
};
