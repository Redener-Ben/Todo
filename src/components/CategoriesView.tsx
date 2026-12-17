import React, { useMemo, useState } from 'react';
import { ArrowRight, Check, Pencil, Plus, Trash2, X } from 'lucide-react';
import { CATEGORY_COLOR_SWATCHES } from '../data/defaults';
import { Category, Task } from '../types/todo';
import { getTodayISO, isTaskCompletedOnDate } from '../utils/date';

interface CategoriesViewProps {
  categories: Category[];
  tasks: Task[];
  onAddCategory: (name: string, color: string) => void;
  onUpdateCategory: (id: string, name: string, color: string) => void;
  onDeleteCategory: (id: string) => void;
  onOpenCategoryTasks: (categoryId: string) => void;
}

export const CategoriesView: React.FC<CategoriesViewProps> = ({
  categories,
  tasks,
  onAddCategory,
  onUpdateCategory,
  onDeleteCategory,
  onOpenCategoryTasks,
}) => {
  const [newName, setNewName] = useState('');
  const [newColor, setNewColor] = useState(CATEGORY_COLOR_SWATCHES[0].value);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editColor, setEditColor] = useState(CATEGORY_COLOR_SWATCHES[0].value);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const todayISO = getTodayISO();

  const statsByCategory = useMemo(() => {
    const map = new Map<string, { open: number; completed: number }>();
    for (const cat of categories) {
      map.set(cat.id, { open: 0, completed: 0 });
    }
    for (const t of tasks) {
      if (!t.categoryId || !map.has(t.categoryId)) continue;
      const entry = map.get(t.categoryId)!;
      if (isTaskCompletedOnDate(t, todayISO)) {
        entry.completed += 1;
      } else {
        entry.open += 1;
      }
    }
    return map;
  }, [categories, tasks, todayISO]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    onAddCategory(trimmed, newColor);
    setNewName('');
  };

  const startEdit = (cat: Category) => {
    setEditingId(cat.id);
    setEditName(cat.name);
    setEditColor(cat.color);
    setConfirmDeleteId(null);
  };

  const saveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingId || !editName.trim()) return;
    onUpdateCategory(editingId, editName, editColor);
    setEditingId(null);
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-[26px] font-semibold tracking-tight text-slate-900 dark:text-[#F5F7FA] sm:text-[30px]">
          Kategorien
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-[#8E96A4]">
          Ordne deine Aufgaben übersichtlich nach Lebensbereichen und Projekten
        </p>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Create New Category */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/[0.07] dark:bg-[#131519] lg:col-span-5 lg:self-start">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-[#F2F4F7]">
            Neue Kategorie erstellen
          </h2>

          <form onSubmit={handleCreate} className="mt-4 space-y-4">
            <label className="block">
              <span className="text-xs font-medium text-slate-500 dark:text-[#8E96A4]">Name</span>
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="z. B. Finanzen, Studium, Fitness…"
                maxLength={32}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#5E8BFF] focus:bg-white focus:outline-none dark:border-white/[0.08] dark:bg-[#0E1014] dark:text-[#F2F4F7] dark:placeholder:text-[#636B78] dark:focus:bg-[#11141B]"
              />
            </label>

            <div>
              <span className="text-xs font-medium text-slate-500 dark:text-[#8E96A4]">
                Akzentfarbe
              </span>
              <div className="mt-2 flex flex-wrap gap-2">
                {CATEGORY_COLOR_SWATCHES.map((swatch) => {
                  const selected = newColor === swatch.value;
                  return (
                    <button
                      key={swatch.value}
                      type="button"
                      onClick={() => setNewColor(swatch.value)}
                      aria-label={`Farbe ${swatch.name}`}
                      aria-pressed={selected}
                      className={`flex h-10 w-10 items-center justify-center rounded-xl transition-transform active:scale-95 ${
                        selected ? 'ring-2 ring-slate-900 ring-offset-2 dark:ring-white dark:ring-offset-[#131519]' : ''
                      }`}
                      style={{ backgroundColor: swatch.value }}
                    >
                      {selected && <Check className="h-4 w-4 text-white stroke-[2.6]" />}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="submit"
              disabled={!newName.trim()}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#5E8BFF] px-4 py-2.5 text-sm font-medium text-white transition-all hover:bg-[#4E7CF5] disabled:opacity-40"
            >
              <Plus className="h-4 w-4" />
              <span>Kategorie anlegen</span>
            </button>
          </form>
        </section>

        {/* Existing Categories List */}
        <section className="rounded-2xl border border-slate-200 bg-white px-5 py-2 dark:border-white/[0.07] dark:bg-[#131519] lg:col-span-7">
          {categories.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-sm font-medium text-slate-700 dark:text-[#D5DBE3]">
                Noch keine Kategorien angelegt
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-[#78808E]">
                Lege links deine erste Kategorie an.
              </p>
            </div>
          ) : (
            categories.map((cat, idx) => {
              const stat = statsByCategory.get(cat.id) ?? { open: 0, completed: 0 };
              const isEditing = editingId === cat.id;
              const isConfirmingDelete = confirmDeleteId === cat.id;

              return (
                <div
                  key={cat.id}
                  className={`py-4 ${
                    idx < categories.length - 1
                      ? 'border-b border-slate-200/75 dark:border-white/[0.06]'
                      : ''
                  }`}
                >
                  {isEditing ? (
                    <form onSubmit={saveEdit} className="space-y-3">
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          maxLength={32}
                          autoFocus
                          className="min-h-[42px] flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 focus:border-[#5E8BFF] focus:outline-none dark:border-white/[0.1] dark:bg-[#0E1014] dark:text-white"
                        />
                        <button
                          type="submit"
                          disabled={!editName.trim()}
                          className="min-h-[42px] rounded-xl bg-[#5E8BFF] px-3.5 text-xs font-medium text-white hover:bg-[#4E7CF5] disabled:opacity-40 whitespace-nowrap"
                        >
                          Speichern
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          aria-label="Abbrechen"
                          className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-white/[0.06]"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {CATEGORY_COLOR_SWATCHES.map((swatch) => (
                          <button
                            key={swatch.value}
                            type="button"
                            onClick={() => setEditColor(swatch.value)}
                            aria-label={swatch.name}
                            className={`flex h-8 w-8 items-center justify-center rounded-lg ${
                              editColor === swatch.value
                                ? 'ring-2 ring-slate-900 ring-offset-2 dark:ring-white dark:ring-offset-[#131519]'
                                : ''
                            }`}
                            style={{ backgroundColor: swatch.value }}
                          >
                            {editColor === swatch.value && (
                              <Check className="h-3.5 w-3.5 text-white stroke-[2.6]" />
                            )}
                          </button>
                        ))}
                      </div>
                    </form>
                  ) : (
                    <div className="flex items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => onOpenCategoryTasks(cat.id)}
                        className="flex min-w-0 flex-1 items-center gap-3.5 text-left group"
                      >
                        <span
                          className="h-3.5 w-3.5 shrink-0 rounded-full"
                          style={{ backgroundColor: cat.color }}
                          aria-hidden="true"
                        />
                        <div className="min-w-0">
                          <p className="truncate text-[15px] font-medium text-slate-900 group-hover:text-[#5E8BFF] dark:text-[#F2F4F7]">
                            {cat.name}
                          </p>
                          <p className="font-mono-num mt-0.5 text-xs text-slate-500 dark:text-[#8E96A4]">
                            {stat.open} offen · {stat.completed} erledigt
                          </p>
                        </div>
                      </button>

                      {isConfirmingDelete ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteCategory(cat.id);
                              setConfirmDeleteId(null);
                            }}
                            className="min-h-[38px] rounded-xl bg-[#EF6461] px-3 text-xs font-medium text-white hover:bg-[#DC524F] whitespace-nowrap"
                          >
                            Löschen
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="min-h-[38px] rounded-xl border border-slate-200 px-3 text-xs font-medium text-slate-600 dark:border-white/[0.1] dark:text-[#9BA3B0] whitespace-nowrap"
                          >
                            Abbrechen
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-0.5">
                          <button
                            type="button"
                            onClick={() => startEdit(cat)}
                            aria-label={`Kategorie "${cat.name}" bearbeiten`}
                            className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-white/[0.06] dark:hover:text-white"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(cat.id)}
                            aria-label={`Kategorie "${cat.name}" löschen`}
                            className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-red-500/10 hover:text-[#EF6461]"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenCategoryTasks(cat.id)}
                            aria-label={`Aufgaben in "${cat.name}" öffnen`}
                            className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 transition-colors hover:text-[#5E8BFF]"
                          >
                            <ArrowRight className="h-4 w-4" />
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </section>
      </div>
    </div>
  );
};
