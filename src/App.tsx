/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Bell,
  CalendarDays,
  CheckSquare,
  FolderKanban,
  LayoutDashboard,
  Plus,
  RotateCcw,
  Settings,
  Sparkles,
  WifiOff,
  X,
} from 'lucide-react';
import { CalendarView } from './components/CalendarView';
import { CategoriesView } from './components/CategoriesView';
import { DashboardView } from './components/DashboardView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { SettingsView } from './components/SettingsView';
import { SmartImportSheet } from './components/SmartImportSheet';
import { TaskSheet } from './components/TaskSheet';
import { TasksView } from './components/TasksView';
import { useOnlineStatus } from './hooks/usePWAInstall';
import { TaskInput, useTodoStore } from './store/useTodoStore';
import { AppView, Task } from './types/todo';
import { getTodayISO, isTaskCompletedOnDate } from './utils/date';

const NAV_ITEMS: { id: AppView; label: string; mobileLabel: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'Übersicht', mobileLabel: 'Heute', icon: LayoutDashboard },
  { id: 'tasks', label: 'Aufgaben', mobileLabel: 'Aufgaben', icon: CheckSquare },
  { id: 'calendar', label: 'Kalender', mobileLabel: 'Kalender', icon: CalendarDays },
  { id: 'categories', label: 'Kategorien', mobileLabel: 'Kategorien', icon: FolderKanban },
  { id: 'settings', label: 'Einstellungen', mobileLabel: 'Menü', icon: Settings },
];

export default function App() {
  const {
    tasks,
    categories,
    settings,
    undoAction,
    dueReminderToast,
    dismissReminderToast,
    dismissUndo,
    addTask,
    addTasksBatch,
    updateTask,
    toggleTaskCompletion,
    deleteTask,
    clearCompletedTasks,
    addCategory,
    updateCategory,
    deleteCategory,
    updateSettings,
    exportBackupJSON,
    importBackupJSON,
    resetAllData,
  } = useTodoStore();

  const isOnline = useOnlineStatus();
  const [activeView, setActiveView] = useState<AppView>('dashboard');
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [smartImportOpen, setSmartImportOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [sheetPrefill, setSheetPrefill] = useState<
    { title?: string; dueDate?: string; categoryId?: string | null } | undefined
  >(undefined);

  const todayISO = getTodayISO();

  const openTaskCount = useMemo(
    () => tasks.filter((t) => !isTaskCompletedOnDate(t, todayISO)).length,
    [tasks, todayISO]
  );

  const openNewTaskSheet = (prefill?: {
    title?: string;
    dueDate?: string;
    categoryId?: string | null;
  }) => {
    setEditingTask(null);
    setSheetPrefill(prefill);
    setSheetOpen(true);
  };

  const openEditTaskSheet = (task: Task) => {
    setEditingTask(task);
    setSheetPrefill(undefined);
    setSheetOpen(true);
  };

  const handleSaveTask = (input: TaskInput, existingId?: string) => {
    if (existingId) {
      updateTask(existingId, input);
    } else {
      addTask(input);
    }
  };

  const handleQuickAddToday = (title: string) => {
    addTask({
      title,
      notes: '',
      priority: 'medium',
      categoryId: null,
      dueDate: todayISO,
      dueTime: null,
      location: '',
      recurrence: 'none',
      reminderEnabled: false,
    });
  };

  const handleNavigateView = (view: AppView, categoryId?: string | null) => {
    if (categoryId !== undefined) {
      setSelectedCategoryFilter(categoryId);
    } else if (view !== 'tasks') {
      setSelectedCategoryFilter(null);
    }
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const showMobileFab =
    activeView === 'dashboard' || activeView === 'tasks' || activeView === 'calendar';

  return (
    <div className="min-h-dvh bg-[#F6F7F9] text-slate-900 transition-colors dark:bg-[#0B0C0E] dark:text-[#F2F4F7]">
      {/* Desktop Left Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-slate-200/80 bg-white/95 px-4 py-6 dark:border-white/[0.06] dark:bg-[#0F1115] lg:flex">
        {/* Single-element Brand Mark */}
        <button
          type="button"
          onClick={() => handleNavigateView('dashboard')}
          className="flex items-center gap-2.5 px-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5E8BFF] rounded-lg"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#5E8BFF]/15 text-[#5E8BFF]">
            <CheckSquare className="h-4 w-4 stroke-[2.4]" />
          </span>
          <span className="font-display text-lg font-semibold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
            Klarheit
          </span>
        </button>

        {/* Primary Actions */}
        <div className="mt-6 space-y-2">
          <button
            type="button"
            onClick={() => openNewTaskSheet({ dueDate: todayISO })}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#5E8BFF] px-4 py-2.5 text-sm font-medium text-white transition-all hover:bg-[#4E7CF5] active:scale-[0.98]"
          >
            <Plus className="h-4 w-4" />
            <span>Neue Aufgabe</span>
          </button>
          <button
            type="button"
            onClick={() => setSmartImportOpen(true)}
            className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-white/[0.08] dark:text-[#D5DBE3] dark:hover:bg-white/[0.05] whitespace-nowrap"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#5E8BFF]" />
            <span>Lokaler KI-Import</span>
          </button>
        </div>

        {/* Navigation Links */}
        <nav aria-label="Hauptnavigation" className="mt-6 flex-1 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigateView(item.id)}
                className={`flex min-h-[44px] w-full items-center justify-between rounded-xl px-3 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-slate-100 text-slate-900 dark:bg-white/[0.08] dark:text-white'
                    : 'text-slate-600 hover:bg-slate-100/70 hover:text-slate-900 dark:text-[#8E96A4] dark:hover:bg-white/[0.04] dark:hover:text-[#F2F4F7]'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-[#5E8BFF]' : ''}`} />
                  <span>{item.label}</span>
                </span>
                {item.id === 'tasks' && openTaskCount > 0 && (
                  <span className="font-mono-num text-xs text-slate-400 dark:text-[#78808E]">
                    {openTaskCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Quiet Bottom Install / Local Privacy Note */}
        <div className="space-y-3 border-t border-slate-200/75 pt-4 dark:border-white/[0.06]">
          <PWAInstallButton variant="full" />
          <p className="px-2 text-[11.5px] leading-relaxed text-slate-400 dark:text-[#636B78]">
            Lokal auf diesem Gerät gespeichert · Offline bereit
          </p>
        </div>
      </aside>

      {/* Mobile Compact Sticky Top Bar (52px — well within 15% mobile sticky cap with 60px bottom nav) */}
      <header className="sticky top-0 z-30 flex h-[52px] items-center justify-between border-b border-slate-200/75 bg-[#F6F7F9]/90 px-4 backdrop-blur-md dark:border-white/[0.06] dark:bg-[#0B0C0E]/90 lg:hidden">
        <button
          type="button"
          onClick={() => handleNavigateView('dashboard')}
          className="font-display text-base font-semibold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
        >
          Klarheit
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSmartImportOpen(true)}
            aria-label="Text oder ChatGPT lokal importieren"
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-800 dark:border-white/[0.09] dark:bg-[#15181F] dark:text-[#E2E6EC] whitespace-nowrap"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#5E8BFF]" />
            <span>KI-Import</span>
          </button>
          <PWAInstallButton variant="compact" />
          {!isOnline && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-[#E5A93C]">
              <WifiOff className="h-3.5 w-3.5" />
              Offline
            </span>
          )}
        </div>
      </header>

      {/* Main Content Canvas */}
      <main className="mx-auto w-full max-w-5xl px-4 pb-28 pt-5 sm:px-6 lg:ml-64 lg:max-w-[calc(100%-16rem)] lg:px-10 lg:pb-14 lg:pt-9">
        <div className="mx-auto w-full max-w-5xl">
          {/* Desktop Offline Banner */}
          {!isOnline && (
            <div className="mb-6 hidden items-center gap-2.5 rounded-xl border border-[#E5A93C]/25 bg-[#E5A93C]/10 px-4 py-2.5 text-xs font-medium text-[#C4821B] dark:text-[#E5A93C] lg:flex">
              <WifiOff className="h-4 w-4 shrink-0" />
              <span>Offline-Modus aktiv — Alle Aufgaben und Änderungen werden lokal auf deinem Gerät gespeichert.</span>
            </div>
          )}

          <AnimatePresence mode="wait">
            <motion.div
              key={activeView}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            >
              {activeView === 'dashboard' && (
                <DashboardView
                  tasks={tasks}
                  categories={categories}
                  userName={settings.userName}
                  onToggleTask={toggleTaskCompletion}
                  onEditTask={openEditTaskSheet}
                  onDeleteTask={deleteTask}
                  onQuickAdd={handleQuickAddToday}
                  onOpenNewTask={openNewTaskSheet}
                  onOpenSmartImport={() => setSmartImportOpen(true)}
                  onNavigateView={handleNavigateView}
                />
              )}

              {activeView === 'tasks' && (
                <TasksView
                  tasks={tasks}
                  categories={categories}
                  initialCategoryId={selectedCategoryFilter}
                  onToggleTask={toggleTaskCompletion}
                  onEditTask={openEditTaskSheet}
                  onDeleteTask={deleteTask}
                  onClearCompleted={clearCompletedTasks}
                  onOpenNewTask={openNewTaskSheet}
                  onOpenSmartImport={() => setSmartImportOpen(true)}
                />
              )}

              {activeView === 'calendar' && (
                <CalendarView
                  tasks={tasks}
                  categories={categories}
                  onToggleTask={toggleTaskCompletion}
                  onEditTask={openEditTaskSheet}
                  onDeleteTask={deleteTask}
                  onOpenNewTask={(prefill) => openNewTaskSheet(prefill)}
                />
              )}

              {activeView === 'categories' && (
                <CategoriesView
                  categories={categories}
                  tasks={tasks}
                  onAddCategory={addCategory}
                  onUpdateCategory={updateCategory}
                  onDeleteCategory={deleteCategory}
                  onOpenCategoryTasks={(catId) => handleNavigateView('tasks', catId)}
                />
              )}

              {activeView === 'settings' && (
                <SettingsView
                  settings={settings}
                  taskCount={tasks.length}
                  categoryCount={categories.length}
                  onUpdateSettings={updateSettings}
                  onExportJSON={exportBackupJSON}
                  onImportJSON={importBackupJSON}
                  onResetAll={resetAllData}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>

      {/* Mobile Thumb-Zone Floating Add Button */}
      {showMobileFab && (
        <button
          type="button"
          onClick={() => openNewTaskSheet({ dueDate: todayISO })}
          aria-label="Neue Aufgabe erstellen"
          className="fixed bottom-[76px] right-4 z-30 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#5E8BFF] text-white shadow-lg shadow-[#5E8BFF]/30 transition-transform active:scale-95 sm:hidden"
        >
          <Plus className="h-6 w-6 stroke-[2.4]" />
        </button>
      )}

      {/* Mobile Fixed Bottom Navigation Bar (Thumb Zone) */}
      <nav
        aria-label="Mobile Navigation"
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200/80 bg-white/95 pb-safe backdrop-blur-md dark:border-white/[0.07] dark:bg-[#0F1115]/95 lg:hidden"
      >
        <div className="grid h-[60px] grid-cols-5 items-center">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigateView(item.id)}
                className={`flex min-h-[48px] flex-col items-center justify-center gap-1 transition-colors ${
                  active
                    ? 'text-[#5E8BFF]'
                    : 'text-slate-500 dark:text-[#78808E]'
                }`}
              >
                <Icon className="h-[20px] w-[20px]" />
                <span className="text-[10.5px] font-medium leading-none tracking-tight whitespace-nowrap">
                  {item.mobileLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Undo Snackbar Toast */}
      <AnimatePresence>
        {undoAction && (
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 14 }}
            transition={{ duration: 0.18 }}
            className="fixed bottom-[78px] left-4 right-20 z-40 mx-auto flex max-w-sm items-center justify-between gap-3 rounded-2xl border border-slate-700/60 bg-[#181B22] px-4 py-3 text-sm text-[#F2F4F7] shadow-xl sm:left-auto sm:right-6 lg:bottom-6"
          >
            <span className="truncate">{undoAction.label}</span>
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  undoAction.restore();
                  dismissUndo();
                }}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-[#5E8BFF] hover:bg-white/[0.07] whitespace-nowrap"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Rückgängig
              </button>
              <button
                type="button"
                onClick={dismissUndo}
                aria-label="Hinweis schließen"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-[#8E96A4] hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* In-App Local Reminder Toast */}
      <AnimatePresence>
        {dueReminderToast && (
          <motion.div
            initial={{ opacity: 0, y: -16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            className="fixed left-4 right-4 top-16 z-50 mx-auto flex max-w-md items-start justify-between gap-3 rounded-2xl border border-[#5E8BFF]/40 bg-[#151922] p-4 text-[#F2F4F7] shadow-2xl lg:top-6"
          >
            <div className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#5E8BFF]/15 text-[#5E8BFF]">
                <Bell className="h-4 w-4" />
              </span>
              <div>
                <p className="text-xs font-medium text-[#5E8BFF]">
                  Erinnerung · {dueReminderToast.dueTime} Uhr
                </p>
                <p className="mt-0.5 text-sm font-semibold">{dueReminderToast.title}</p>
                {dueReminderToast.notes && (
                  <p className="mt-0.5 text-xs text-[#9BA3B0]">{dueReminderToast.notes}</p>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={dismissReminderToast}
              aria-label="Erinnerung schließen"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[#8E96A4] hover:bg-white/[0.06] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Task Editor Bottom Sheet / Modal */}
      <TaskSheet
        open={sheetOpen}
        editingTask={editingTask}
        prefill={sheetPrefill}
        categories={categories}
        onClose={() => setSheetOpen(false)}
        onSave={handleSaveTask}
        onDelete={deleteTask}
      />

      {/* Local On-Device AI Text Import Sheet */}
      <SmartImportSheet
        open={smartImportOpen}
        categories={categories}
        onClose={() => setSmartImportOpen(false)}
        onImportTasks={(imported) => addTasksBatch(imported)}
      />
    </div>
  );
}
