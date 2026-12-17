import { AppSettings, Category, Task } from '../types/todo';
import { addDaysISO, getTodayISO } from '../utils/date';

export const CATEGORY_COLOR_SWATCHES = [
  { name: 'Kobalt', value: '#5E8BFF' },
  { name: 'Smaragd', value: '#38B28B' },
  { name: 'Bernstein', value: '#E5A93C' },
  { name: 'Koralle', value: '#EF6461' },
  { name: 'Schiefer', value: '#8D99AE' },
  { name: 'Lavendel', value: '#9B8AFB' },
  { name: 'Petrol', value: '#3CAEA3' },
  { name: 'Kupfer', value: '#D97F54' },
];

export const DEFAULT_SETTINGS: AppSettings = {
  userName: '',
  theme: 'dark',
  notificationsEnabled: false,
  weekStartsOnMonday: true,
};

export function createInitialCategories(): Category[] {
  const now = new Date().toISOString();
  return [
    { id: 'cat-persoenlich', name: 'Persönlich', color: '#5E8BFF', createdAt: now },
    { id: 'cat-arbeit', name: 'Arbeit', color: '#9B8AFB', createdAt: now },
    { id: 'cat-alltag', name: 'Alltag', color: '#38B28B', createdAt: now },
    { id: 'cat-gesundheit', name: 'Gesundheit', color: '#3CAEA3', createdAt: now },
    { id: 'cat-projekte', name: 'Projekte', color: '#E5A93C', createdAt: now },
  ];
}

export function createInitialTasks(): Task[] {
  const today = getTodayISO();
  const tomorrow = addDaysISO(today, 1);
  const inThreeDays = addDaysISO(today, 3);
  const now = new Date().toISOString();

  return [
    {
      id: 'task-welcome-1',
      title: 'Tagesziele für heute kurz priorisieren',
      notes: 'Die drei wichtigsten Aufgaben festlegen und Ablenkungen stummschalten.',
      completed: false,
      completedDates: [],
      priority: 'high',
      categoryId: 'cat-persoenlich',
      dueDate: today,
      dueTime: '09:00',
      location: 'Zuhause',
      recurrence: 'daily',
      reminderEnabled: true,
      createdAt: now,
      completedAt: null,
    },
    {
      id: 'task-welcome-2',
      title: '30 Minuten Bewegung oder Spaziergang',
      notes: 'Frische Luft tanken, ohne aufs Smartphone zu schauen.',
      completed: false,
      completedDates: [],
      priority: 'medium',
      categoryId: 'cat-gesundheit',
      dueDate: today,
      dueTime: '17:30',
      location: 'Park',
      recurrence: 'daily',
      reminderEnabled: true,
      createdAt: now,
      completedAt: null,
    },
    {
      id: 'task-welcome-3',
      title: 'Wocheneinkauf planen & Zutaten notieren',
      notes: 'Frisches Gemüse, Haferflocken, Kaffeebohnen und Olivenöl prüfen.',
      completed: false,
      completedDates: [],
      priority: 'medium',
      categoryId: 'cat-alltag',
      dueDate: today,
      dueTime: '18:30',
      location: 'Supermarkt',
      recurrence: 'none',
      reminderEnabled: false,
      createdAt: now,
      completedAt: null,
    },
    {
      id: 'task-welcome-4',
      title: 'Wichtige Unterlagen sortieren & abheften',
      notes: 'Rechnungen und Verträge der letzten zwei Wochen digital ablegen.',
      completed: false,
      completedDates: [],
      priority: 'low',
      categoryId: 'cat-arbeit',
      dueDate: tomorrow,
      dueTime: '14:00',
      location: 'Schreibtisch',
      recurrence: 'none',
      reminderEnabled: false,
      createdAt: now,
      completedAt: null,
    },
    {
      id: 'task-welcome-5',
      title: 'Wöchentlicher Rückblick & Backup erstellen',
      notes: 'Erledigte Aufgaben prüfen und unter Einstellungen ein lokales JSON-Backup sichern.',
      completed: false,
      completedDates: [],
      priority: 'low',
      categoryId: 'cat-projekte',
      dueDate: inThreeDays,
      dueTime: '19:00',
      location: '',
      recurrence: 'weekly',
      reminderEnabled: true,
      createdAt: now,
      completedAt: null,
    },
  ];
}
