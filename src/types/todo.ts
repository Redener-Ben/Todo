export type Priority = 'low' | 'medium' | 'high';

export type Recurrence = 'none' | 'daily' | 'weekdays' | 'weekly' | 'monthly';

export type AppView = 'dashboard' | 'tasks' | 'calendar' | 'categories' | 'settings';

export type StatusFilter = 'all' | 'open' | 'completed' | 'today' | 'overdue' | 'recurring';

export type SortOption = 'dueDate' | 'priority' | 'createdAt' | 'title';

export interface Category {
  id: string;
  name: string;
  color: string;
  createdAt: string;
}

export interface Task {
  id: string;
  title: string;
  notes: string;
  completed: boolean;
  /**
   * ISO date strings (YYYY-MM-DD) when a recurring task was marked completed.
   * Allows daily/weekly/monthly tasks to stay checked off for today while
   * automatically reappearing open on the next scheduled cycle.
   */
  completedDates: string[];
  priority: Priority;
  categoryId: string | null;
  /** YYYY-MM-DD */
  dueDate: string | null;
  /** HH:mm */
  dueTime: string | null;
  /** Optional place/location ("Wo") */
  location: string;
  recurrence: Recurrence;
  reminderEnabled: boolean;
  createdAt: string;
  completedAt: string | null;
}

export interface AppSettings {
  userName: string;
  theme: 'dark' | 'light';
  notificationsEnabled: boolean;
  weekStartsOnMonday: boolean;
}

export interface PersistedPayload {
  version: number;
  exportedAt?: string;
  tasks: Task[];
  categories: Category[];
  settings: AppSettings;
}

export interface UndoAction {
  label: string;
  restore: () => void;
}
