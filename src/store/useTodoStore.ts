import { useCallback, useEffect, useRef, useState } from 'react';
import {
  createInitialCategories,
  createInitialTasks,
  DEFAULT_SETTINGS,
} from '../data/defaults';
import {
  AppSettings,
  Category,
  PersistedPayload,
  Priority,
  Recurrence,
  Task,
  UndoAction,
} from '../types/todo';
import { getTodayISO, isTaskCompletedOnDate, isTaskScheduledOnDate } from '../utils/date';

const STORAGE_KEY = 'klarheit_todo_state_v1';
const STORAGE_VERSION = 2;

function generateId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function loadInitialState(): PersistedPayload {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        version: STORAGE_VERSION,
        tasks: createInitialTasks(),
        categories: createInitialCategories(),
        settings: DEFAULT_SETTINGS,
      };
    }
    const parsed = JSON.parse(raw) as Partial<PersistedPayload>;
    if (!Array.isArray(parsed.tasks) || !Array.isArray(parsed.categories)) {
      throw new Error('Ungültige Datenstruktur');
    }

    const storedVersion = typeof parsed.version === 'number' ? parsed.version : 1;

    // On upgrade from v1 -> v2, remove untouched starter demo tasks (task-welcome-*)
    // while keeping any task the user created or edited.
    const cleanedTasks = parsed.tasks
      .filter((t) => {
        if (storedVersion < 2 && typeof t.id === 'string' && t.id.startsWith('task-welcome-')) {
          return false;
        }
        return true;
      })
      .map((t) => ({
        ...t,
        notes: typeof t.notes === 'string' ? t.notes : '',
        completedDates: Array.isArray(t.completedDates) ? t.completedDates : [],
        recurrence: t.recurrence ?? 'none',
        reminderEnabled: Boolean(t.reminderEnabled),
        dueDate: t.dueDate ?? null,
        dueTime: t.dueTime ?? null,
        location: typeof t.location === 'string' ? t.location : '',
        categoryId: t.categoryId ?? null,
        completedAt: t.completedAt ?? null,
      }));

    return {
      version: STORAGE_VERSION,
      tasks: cleanedTasks,
      categories: parsed.categories,
      settings: {
        ...DEFAULT_SETTINGS,
        ...(parsed.settings ?? {}),
      },
    };
  } catch {
    return {
      version: STORAGE_VERSION,
      tasks: createInitialTasks(),
      categories: createInitialCategories(),
      settings: DEFAULT_SETTINGS,
    };
  }
}

export interface TaskInput {
  title: string;
  notes: string;
  priority: Priority;
  categoryId: string | null;
  dueDate: string | null;
  dueTime: string | null;
  location: string;
  recurrence: Recurrence;
  reminderEnabled: boolean;
}

export function useTodoStore() {
  const [state, setState] = useState<PersistedPayload>(() => loadInitialState());
  const stateRef = useRef<PersistedPayload>(state);
  stateRef.current = state;

  const [undoAction, setUndoAction] = useState<UndoAction | null>(null);
  const [dueReminderToast, setDueReminderToast] = useState<Task | null>(null);
  const undoTimerRef = useRef<number | null>(null);
  const firedRemindersRef = useRef<Set<string>>(new Set());

  // Persist every change immediately to localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors cleanly
    }
  }, [state]);

  // Sync html .dark class & meta theme-color
  useEffect(() => {
    const root = document.documentElement;
    const isDark = state.settings.theme === 'dark';
    root.classList.toggle('dark', isDark);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', isDark ? '#0B0C0E' : '#F6F7F9');
    }
  }, [state.settings.theme]);

  // Local offline reminder watcher (checks every 30s for due tasks with reminders)
  useEffect(() => {
    const checkReminders = () => {
      const now = new Date();
      const todayISO = getTodayISO();
      const currentHHMM = `${String(now.getHours()).padStart(2, '0')}:${String(
        now.getMinutes()
      ).padStart(2, '0')}`;

      for (const task of state.tasks) {
        if (!task.reminderEnabled || !task.dueTime) continue;
        if (!isTaskScheduledOnDate(task, todayISO)) continue;
        if (isTaskCompletedOnDate(task, todayISO)) continue;

        const key = `${task.id}_${todayISO}_${task.dueTime}`;
        if (firedRemindersRef.current.has(key)) continue;

        if (task.dueTime === currentHHMM) {
          firedRemindersRef.current.add(key);
          setDueReminderToast(task);

          if (
            state.settings.notificationsEnabled &&
            typeof Notification !== 'undefined' &&
            Notification.permission === 'granted'
          ) {
            try {
              new Notification('Erinnerung · Klarheit', {
                body: `${task.title}${task.location ? ` (${task.location})` : ''}${
                  task.notes ? ` — ${task.notes}` : ''
                }`,
                icon: '/pwa-192x192.png',
                tag: key,
              });
            } catch {
              // Fallback to in-app reminder toast already set above
            }
          }
        }
      }
    };

    checkReminders();
    const interval = window.setInterval(checkReminders, 30_000);
    return () => window.clearInterval(interval);
  }, [state.tasks, state.settings.notificationsEnabled]);

  const showUndo = useCallback((label: string, restore: () => void) => {
    if (undoTimerRef.current) {
      window.clearTimeout(undoTimerRef.current);
    }
    setUndoAction({ label, restore });
    undoTimerRef.current = window.setTimeout(() => {
      setUndoAction(null);
    }, 5000);
  }, []);

  const dismissUndo = useCallback(() => {
    if (undoTimerRef.current) {
      window.clearTimeout(undoTimerRef.current);
    }
    setUndoAction(null);
  }, []);

  const addTask = useCallback((input: TaskInput): Task => {
    const now = new Date().toISOString();
    const newTask: Task = {
      id: generateId('task'),
      title: input.title.trim(),
      notes: input.notes.trim(),
      completed: false,
      completedDates: [],
      priority: input.priority,
      categoryId: input.categoryId,
      dueDate: input.dueDate || (input.recurrence !== 'none' ? getTodayISO() : null),
      dueTime: input.dueTime || null,
      location: (input.location ?? '').trim(),
      recurrence: input.recurrence,
      reminderEnabled: input.reminderEnabled,
      createdAt: now,
      completedAt: null,
    };

    setState((prev) => ({
      ...prev,
      tasks: [newTask, ...prev.tasks],
    }));

    return newTask;
  }, []);

  const addTasksBatch = useCallback(
    (inputs: TaskInput[]): Task[] => {
      if (inputs.length === 0) return [];
      const now = new Date().toISOString();
      const created: Task[] = inputs
        .filter((i) => i.title.trim().length > 0)
        .map((input) => ({
          id: generateId('task'),
          title: input.title.trim(),
          notes: input.notes.trim(),
          completed: false,
          completedDates: [],
          priority: input.priority,
          categoryId: input.categoryId,
          dueDate: input.dueDate || (input.recurrence !== 'none' ? getTodayISO() : null),
          dueTime: input.dueTime || null,
          location: (input.location ?? '').trim(),
          recurrence: input.recurrence,
          reminderEnabled: input.reminderEnabled,
          createdAt: now,
          completedAt: null,
        }));

      if (created.length === 0) return [];

      const snapshot = stateRef.current.tasks;
      setState((prev) => ({
        ...prev,
        tasks: [...created, ...prev.tasks],
      }));

      showUndo(
        `${created.length} ${created.length === 1 ? 'Aufgabe' : 'Aufgaben'} hinzugefügt`,
        () => {
          setState((prev) => ({ ...prev, tasks: snapshot }));
        }
      );

      return created;
    },
    [showUndo]
  );

  const updateTask = useCallback((id: string, input: Partial<TaskInput>) => {
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((task) => {
        if (task.id !== id) return task;
        return {
          ...task,
          ...input,
          title: input.title !== undefined ? input.title.trim() : task.title,
          notes: input.notes !== undefined ? input.notes.trim() : task.notes,
          location: input.location !== undefined ? input.location.trim() : task.location,
        };
      }),
    }));
  }, []);

  const toggleTaskCompletion = useCallback(
    (id: string, targetDateISO: string = getTodayISO()) => {
      const snapshot = stateRef.current.tasks;
      const targetTask = snapshot.find((t) => t.id === id);
      if (!targetTask) return;

      const currentlyDone = isTaskCompletedOnDate(targetTask, targetDateISO);
      const actionLabel = currentlyDone ? 'Als offen markiert' : 'Aufgabe erledigt';

      setState((prev) => ({
        ...prev,
        tasks: prev.tasks.map((task) => {
          if (task.id !== id) return task;
          if (task.recurrence === 'none') {
            return {
              ...task,
              completed: !currentlyDone,
              completedAt: !currentlyDone ? new Date().toISOString() : null,
            };
          }
          const nextDates = currentlyDone
            ? task.completedDates.filter((d) => d !== targetDateISO)
            : Array.from(new Set([...task.completedDates, targetDateISO])).sort();
          return {
            ...task,
            completedDates: nextDates,
            completedAt: !currentlyDone ? new Date().toISOString() : task.completedAt,
          };
        }),
      }));

      showUndo(actionLabel, () => {
        setState((prev) => ({ ...prev, tasks: snapshot }));
      });
    },
    [showUndo]
  );

  const deleteTask = useCallback(
    (id: string) => {
      const snapshot = stateRef.current.tasks;
      if (!snapshot.some((t) => t.id === id)) return;

      setState((prev) => ({
        ...prev,
        tasks: prev.tasks.filter((t) => t.id !== id),
      }));

      showUndo('Aufgabe gelöscht', () => {
        setState((prev) => ({ ...prev, tasks: snapshot }));
      });
    },
    [showUndo]
  );

  const clearCompletedTasks = useCallback(() => {
    const snapshot = stateRef.current.tasks;
    const hasCompleted = snapshot.some((t) => t.recurrence === 'none' && t.completed);
    if (!hasCompleted) return;

    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.filter((t) => !(t.recurrence === 'none' && t.completed)),
    }));

    showUndo('Erledigte Aufgaben entfernt', () => {
      setState((prev) => ({ ...prev, tasks: snapshot }));
    });
  }, [showUndo]);

  const addCategory = useCallback((name: string, color: string): Category => {
    const newCat: Category = {
      id: generateId('cat'),
      name: name.trim(),
      color,
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      categories: [...prev.categories, newCat],
    }));
    return newCat;
  }, []);

  const updateCategory = useCallback((id: string, name: string, color: string) => {
    setState((prev) => ({
      ...prev,
      categories: prev.categories.map((cat) =>
        cat.id === id ? { ...cat, name: name.trim(), color } : cat
      ),
    }));
  }, []);

  const deleteCategory = useCallback(
    (id: string) => {
      const prevSnapshot = stateRef.current;
      if (!prevSnapshot.categories.some((c) => c.id === id)) return;

      setState((prev) => ({
        ...prev,
        categories: prev.categories.filter((c) => c.id !== id),
        tasks: prev.tasks.map((t) =>
          t.categoryId === id ? { ...t, categoryId: null } : t
        ),
      }));

      showUndo('Kategorie gelöscht', () => {
        setState(prevSnapshot);
      });
    },
    [showUndo]
  );

  const updateSettings = useCallback((partial: Partial<AppSettings>) => {
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        ...partial,
      },
    }));
  }, []);

  const exportBackupJSON = useCallback((): string => {
    const payload: PersistedPayload = {
      ...stateRef.current,
      exportedAt: new Date().toISOString(),
    };
    return JSON.stringify(payload, null, 2);
  }, []);

  const importBackupJSON = useCallback((jsonText: string): { ok: boolean; message: string } => {
    try {
      const parsed = JSON.parse(jsonText) as Partial<PersistedPayload>;
      if (!Array.isArray(parsed.tasks) || !Array.isArray(parsed.categories)) {
        return { ok: false, message: 'Die Datei enthält kein gültiges Klarheit-Backup.' };
      }
      const nextPayload: PersistedPayload = {
        version: STORAGE_VERSION,
        tasks: parsed.tasks.map((t) => ({
          id: typeof t.id === 'string' ? t.id : generateId('task'),
          title: typeof t.title === 'string' ? t.title : 'Unbenannte Aufgabe',
          notes: typeof t.notes === 'string' ? t.notes : '',
          completed: Boolean(t.completed),
          completedDates: Array.isArray(t.completedDates) ? t.completedDates : [],
          priority:
            t.priority === 'high' || t.priority === 'medium' || t.priority === 'low'
              ? t.priority
              : 'medium',
          categoryId: typeof t.categoryId === 'string' ? t.categoryId : null,
          dueDate: typeof t.dueDate === 'string' ? t.dueDate : null,
          dueTime: typeof t.dueTime === 'string' ? t.dueTime : null,
          location: typeof t.location === 'string' ? t.location : '',
          recurrence:
            t.recurrence === 'daily' ||
            t.recurrence === 'weekdays' ||
            t.recurrence === 'weekly' ||
            t.recurrence === 'monthly'
              ? t.recurrence
              : 'none',
          reminderEnabled: Boolean(t.reminderEnabled),
          createdAt: typeof t.createdAt === 'string' ? t.createdAt : new Date().toISOString(),
          completedAt: typeof t.completedAt === 'string' ? t.completedAt : null,
        })),
        categories: parsed.categories.map((c) => ({
          id: typeof c.id === 'string' ? c.id : generateId('cat'),
          name: typeof c.name === 'string' ? c.name : 'Kategorie',
          color: typeof c.color === 'string' ? c.color : '#5E8BFF',
          createdAt: typeof c.createdAt === 'string' ? c.createdAt : new Date().toISOString(),
        })),
        settings: {
          ...DEFAULT_SETTINGS,
          ...(parsed.settings ?? {}),
        },
      };
      setState(nextPayload);
      return {
        ok: true,
        message: `${nextPayload.tasks.length} Aufgaben und ${nextPayload.categories.length} Kategorien erfolgreich wiederhergestellt.`,
      };
    } catch {
      return { ok: false, message: 'Fehler beim Lesen der Backup-Datei (ungültiges JSON).' };
    }
  }, []);

  const resetAllData = useCallback(() => {
    setState((prev) => ({
      version: STORAGE_VERSION,
      tasks: [],
      categories: createInitialCategories(),
      settings: prev.settings,
    }));
  }, []);

  return {
    tasks: state.tasks,
    categories: state.categories,
    settings: state.settings,
    undoAction,
    dueReminderToast,
    dismissReminderToast: () => setDueReminderToast(null),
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
  };
}
