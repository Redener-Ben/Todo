import { TaskInput } from '../store/useTodoStore';
import { Category, Priority, Recurrence } from '../types/todo';
import { addDaysISO, getTodayISO, toISODate } from './date';

export type LocalEngineMode = 'pixel-nano' | 'offline-nlp';

export interface ParsedDraftTask extends TaskInput {
  draftId: string;
  selected: boolean;
  confidence: 'high' | 'medium';
}

export interface LocalAIStatus {
  pixelNanoAvailable: boolean;
  pixelNanoState: 'available' | 'downloadable' | 'unavailable';
  label: string;
}

// Type definitions for Chrome / Android Pixel Built-in On-Device AI (Prompt API / Gemini Nano)
interface BuiltInLanguageModelSession {
  prompt: (input: string) => Promise<string>;
  destroy?: () => void;
}

interface BuiltInLanguageModelAPI {
  availability?: () => Promise<'available' | 'downloadable' | 'downloading' | 'unavailable'>;
  capabilities?: () => Promise<{ available: 'readily' | 'after-download' | 'no' }>;
  create: (options?: {
    systemPrompt?: string;
    initialPrompts?: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>;
    temperature?: number;
    topK?: number;
  }) => Promise<BuiltInLanguageModelSession>;
}

function getBuiltInLanguageModelAPI(): BuiltInLanguageModelAPI | null {
  const g = globalThis as unknown as {
    LanguageModel?: BuiltInLanguageModelAPI;
    ai?: { languageModel?: BuiltInLanguageModelAPI };
  };
  if (g.LanguageModel && typeof g.LanguageModel.create === 'function') {
    return g.LanguageModel;
  }
  if (g.ai?.languageModel && typeof g.ai.languageModel.create === 'function') {
    return g.ai.languageModel;
  }
  return null;
}

/**
 * Checks if the device (e.g. Google Pixel with Chrome Built-in AI / AICore Gemini Nano)
 * provides an on-device local LLM. Completely offline & free.
 */
export async function detectLocalAIStatus(): Promise<LocalAIStatus> {
  try {
    const api = getBuiltInLanguageModelAPI();
    if (!api) {
      return {
        pixelNanoAvailable: false,
        pixelNanoState: 'unavailable',
        label: 'Lokale Offline-Engine (100 % auf dem Gerät)',
      };
    }

    if (typeof api.availability === 'function') {
      const status = await api.availability();
      if (status === 'available') {
        return {
          pixelNanoAvailable: true,
          pixelNanoState: 'available',
          label: 'Pixel On-Device KI aktiv (Gemini Nano lokal)',
        };
      }
      if (status === 'downloadable' || status === 'downloading') {
        return {
          pixelNanoAvailable: true,
          pixelNanoState: 'downloadable',
          label: 'Pixel On-Device KI bereit (lokales Modell)',
        };
      }
    } else if (typeof api.capabilities === 'function') {
      const caps = await api.capabilities();
      if (caps.available === 'readily') {
        return {
          pixelNanoAvailable: true,
          pixelNanoState: 'available',
          label: 'Pixel On-Device KI aktiv (Gemini Nano lokal)',
        };
      }
      if (caps.available === 'after-download') {
        return {
          pixelNanoAvailable: true,
          pixelNanoState: 'downloadable',
          label: 'Pixel On-Device KI bereit (lokales Modell)',
        };
      }
    }
  } catch {
    // Gracefully fall back to built-in offline NLP engine
  }

  return {
    pixelNanoAvailable: false,
    pixelNanoState: 'unavailable',
    label: 'Lokale Offline-Engine (100 % auf dem Gerät)',
  };
}

// ---------------------------------------------------------------------------
// Schicht 1: Pixel On-Device KI (Chrome Built-in Gemini Nano)
// ---------------------------------------------------------------------------

async function parseWithPixelNano(
  rawText: string,
  categories: Category[]
): Promise<ParsedDraftTask[] | null> {
  const api = getBuiltInLanguageModelAPI();
  if (!api) return null;

  const todayISO = getTodayISO();
  const weekdayDE = new Intl.DateTimeFormat('de-DE', { weekday: 'long' }).format(new Date());
  const catList = categories.map((c) => `${c.id}:${c.name}`).join(', ');

  const systemPrompt = [
    'Du bist ein lokaler Aufgaben-Parser für eine deutsche To-do-App.',
    `Heute ist ${weekdayDE}, der ${todayISO}.`,
    `Verfügbare Kategorien (id:name): ${catList || 'keine'}.`,
    'Extrahiere aus dem Text des Nutzers (z. B. ChatGPT-Plan, Notizen oder Termine) alle Aufgaben als reines JSON-Array ohne Markdown-Codeblock.',
    'Jedes Objekt hat genau diese Felder:',
    '{"title": string, "dueDate": "YYYY-MM-DD"|null, "dueTime": "HH:mm"|null, "location": string, "priority": "low"|"medium"|"high", "recurrence": "none"|"daily"|"weekdays"|"weekly"|"monthly", "categoryId": string|null, "notes": string}',
    'Antworte ausschließlich mit validem JSON.',
  ].join('\n');

  let session: BuiltInLanguageModelSession | null = null;
  try {
    session = await api.create({
      systemPrompt,
      temperature: 0.1,
      topK: 3,
    });

    const response = await session.prompt(rawText);
    const jsonMatch = response.match(/\[[\s\S]*\]/);
    if (!jsonMatch) return null;

    const parsed = JSON.parse(jsonMatch[0]);
    if (!Array.isArray(parsed) || parsed.length === 0) return null;

    const validCategoryIds = new Set(categories.map((c) => c.id));
    const categoryNameMap = new Map(categories.map((c) => [c.name.toLowerCase(), c.id]));

    return parsed
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item.title === 'string' && item.title.trim()))
      .map((item, idx) => {
        const rawCat = typeof item.categoryId === 'string' ? item.categoryId : null;
        let resolvedCat: string | null = null;
        if (rawCat && validCategoryIds.has(rawCat)) {
          resolvedCat = rawCat;
        } else if (rawCat && categoryNameMap.has(rawCat.toLowerCase())) {
          resolvedCat = categoryNameMap.get(rawCat.toLowerCase()) ?? null;
        } else {
          resolvedCat = inferCategoryId(
            `${String(item.title)} ${String(item.location ?? '')} ${String(item.notes ?? '')}`,
            categories
          );
        }

        const dueDate =
          typeof item.dueDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(item.dueDate)
            ? item.dueDate
            : null;
        const dueTime =
          typeof item.dueTime === 'string' && /^\d{2}:\d{2}$/.test(item.dueTime)
            ? item.dueTime
            : null;
        const priority: Priority =
          item.priority === 'high' || item.priority === 'low' || item.priority === 'medium'
            ? item.priority
            : 'medium';
        const recurrence: Recurrence =
          item.recurrence === 'daily' ||
          item.recurrence === 'weekdays' ||
          item.recurrence === 'weekly' ||
          item.recurrence === 'monthly'
            ? item.recurrence
            : 'none';

        return {
          draftId: `nano-${Date.now()}-${idx}`,
          selected: true,
          confidence: 'high' as const,
          title: String(item.title).trim(),
          notes: typeof item.notes === 'string' ? item.notes.trim() : '',
          location: typeof item.location === 'string' ? item.location.trim() : '',
          dueDate,
          dueTime,
          priority,
          recurrence,
          categoryId: resolvedCat,
          reminderEnabled: Boolean(dueTime),
        };
      });
  } catch {
    return null;
  } finally {
    session?.destroy?.();
  }
}

// ---------------------------------------------------------------------------
// Schicht 2: Lokale Offline-NLP-Engine (funktioniert garantiert auf jedem Gerät)
// ---------------------------------------------------------------------------

const MONTHS_DE: Record<string, number> = {
  januar: 0,
  jan: 0,
  februar: 1,
  feb: 1,
  märz: 2,
  maerz: 2,
  mär: 2,
  april: 3,
  apr: 3,
  mai: 4,
  juni: 5,
  jun: 5,
  juli: 6,
  jul: 6,
  august: 7,
  aug: 7,
  september: 8,
  sep: 8,
  sept: 8,
  oktober: 9,
  okt: 9,
  november: 10,
  nov: 10,
  dezember: 11,
  dez: 11,
};

const WEEKDAYS_DE: Record<string, number> = {
  sonntag: 0,
  so: 0,
  montag: 1,
  mo: 1,
  dienstag: 2,
  di: 2,
  mittwoch: 3,
  mi: 3,
  donnerstag: 4,
  do: 4,
  freitag: 5,
  fr: 5,
  samstag: 6,
  sa: 6,
};

const CATEGORY_HINTS: Record<string, string[]> = {
  gesundheit: [
    'arzt', 'zahnarzt', 'gym', 'fitness', 'fitnessstudio', 'sport', 'joggen', 'laufen',
    'training', 'workout', 'apotheke', 'medikament', 'yoga', 'spaziergang', 'praxis', 'klinik',
    'wasser trinken', 'schwimmen', 'physio',
  ],
  arbeit: [
    'meeting', 'büro', 'buero', 'chef', 'kunde', 'mail', 'e-mail', 'präsentation', 'bericht',
    'call', 'zoom', 'teams', 'office', 'kollegen', 'deadline', 'projektmeeting', 'bewerbung',
    'uni', 'vorlesung', 'klausur', 'lernen', 'seminar', 'schule',
  ],
  alltag: [
    'einkauf', 'einkaufen', 'rewe', 'edeka', 'aldi', 'lidl', 'dm', 'rossmann', 'supermarkt',
    'putzen', 'waschen', 'wäsche', 'müll', 'post', 'paket', 'friseur', 'auto', 'tanken',
    'kochen', 'aufräumen', 'bank', 'überweisen', 'rechnung',
  ],
  projekte: [
    'app', 'code', 'programmieren', 'website', 'design', 'planen', 'konzept', 'release',
    'backup', 'git', 'github', 'apk', 'video', 'schneiden', 'portfolio',
  ],
  persönlich: [
    'freund', 'freunde', 'familie', 'mama', 'papa', 'geburtstag', 'abendessen', 'essen gehen',
    'kino', 'urlaub', 'lesen', 'buch', 'anrufen', 'treffen', 'café', 'cafe', 'restaurant',
  ],
};

function inferCategoryId(text: string, categories: Category[]): string | null {
  const lower = text.toLowerCase();

  // 1. Direct match against user's category names
  for (const cat of categories) {
    if (lower.includes(cat.name.toLowerCase())) {
      return cat.id;
    }
  }

  // 2. Semantic hint match against user's categories
  for (const cat of categories) {
    const catKey = cat.name.toLowerCase();
    for (const [hintKey, keywords] of Object.entries(CATEGORY_HINTS)) {
      if (catKey.includes(hintKey) || hintKey.includes(catKey)) {
        if (keywords.some((kw) => lower.includes(kw))) {
          return cat.id;
        }
      }
    }
  }

  return null;
}

function getNextWeekdayISO(targetDow: number, forceNextWeek = false): string {
  const now = new Date();
  const currentDow = now.getDay();
  let delta = (targetDow - currentDow + 7) % 7;
  if (delta === 0 && forceNextWeek) delta = 7;
  else if (forceNextWeek && delta < 7) delta += 7;
  return addDaysISO(toISODate(now), delta);
}

function extractDate(text: string): { dateISO: string | null; matchedText: string | null } {
  const todayISO = getTodayISO();
  const now = new Date();

  // 1. ISO date YYYY-MM-DD
  const isoMatch = text.match(/\b(20\d{2}-\d{2}-\d{2})\b/);
  if (isoMatch) {
    return { dateISO: isoMatch[1], matchedText: isoMatch[0] };
  }

  // 2. German DD.MM.YYYY or DD.MM.
  const deNumeric = text.match(/\b(?:am\s+|den\s+)?(\d{1,2})\.(\d{1,2})\.(\d{2,4})?(?!\d)/i);
  if (deNumeric) {
    const day = parseInt(deNumeric[1], 10);
    const month = parseInt(deNumeric[2], 10);
    if (day >= 1 && day <= 31 && month >= 1 && month <= 12) {
      let year = now.getFullYear();
      if (deNumeric[3]) {
        const y = parseInt(deNumeric[3], 10);
        year = y < 100 ? 2000 + y : y;
      } else {
        const candidate = new Date(year, month - 1, day);
        const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        if (candidate < startOfToday) {
          year += 1;
        }
      }
      const d = new Date(year, month - 1, day);
      if (d.getMonth() === month - 1 && d.getDate() === day) {
        return { dateISO: toISODate(d), matchedText: deNumeric[0] };
      }
    }
  }

  // 3. Written German month: "20. Dezember" / "am 5. Jan"
  const monthNames = Object.keys(MONTHS_DE).join('|');
  const deWordMonth = text.match(
    new RegExp(`\\b(?:am\\s+|den\\s+)?(\\d{1,2})\\.?\\s*(${monthNames})(?:\\s+(20\\d{2}))?\\b`, 'i')
  );
  if (deWordMonth) {
    const day = parseInt(deWordMonth[1], 10);
    const monthIdx = MONTHS_DE[deWordMonth[2].toLowerCase()];
    if (day >= 1 && day <= 31 && monthIdx !== undefined) {
      let year = deWordMonth[3] ? parseInt(deWordMonth[3], 10) : now.getFullYear();
      const candidate = new Date(year, monthIdx, day);
      const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      if (!deWordMonth[3] && candidate < startOfToday) year += 1;
      return { dateISO: toISODate(new Date(year, monthIdx, day)), matchedText: deWordMonth[0] };
    }
  }

  // 4. Relative German keywords
  const overTomorrow = text.match(/\bübermorgen\b/i);
  if (overTomorrow) return { dateISO: addDaysISO(todayISO, 2), matchedText: overTomorrow[0] };

  const tomorrow = text.match(/\bmorgen\b/i);
  if (tomorrow && !/\bjeden\s+morgen\b/i.test(text) && !/\bam\s+morgen\b/i.test(text)) {
    return { dateISO: addDaysISO(todayISO, 1), matchedText: tomorrow[0] };
  }

  const todayMatch = text.match(/\bheute\b/i);
  if (todayMatch) return { dateISO: todayISO, matchedText: todayMatch[0] };

  const inDays = text.match(/\bin\s+(\d{1,2})\s+tag(?:en)?\b/i);
  if (inDays) {
    return { dateISO: addDaysISO(todayISO, parseInt(inDays[1], 10)), matchedText: inDays[0] };
  }

  const nextWeek = text.match(/\bnächste[nr]?\s+woche\b/i);
  if (nextWeek) return { dateISO: addDaysISO(todayISO, 7), matchedText: nextWeek[0] };

  // 5. German weekday names (e.g. "am Freitag", "nächsten Montag", "Dienstag:")
  const weekdayRegex =
    /\b(?:(nächste[nm]?|kommende[nm]?|diesen|am|jeden)\s+)?(montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag)\b/i;
  const wdMatch = text.match(weekdayRegex);
  if (wdMatch) {
    const prefix = (wdMatch[1] ?? '').toLowerCase();
    const dow = WEEKDAYS_DE[wdMatch[2].toLowerCase()];
    const forceNext = prefix.startsWith('nächst');
    return { dateISO: getNextWeekdayISO(dow, forceNext), matchedText: wdMatch[0] };
  }

  return { dateISO: null, matchedText: null };
}

function extractTime(text: string): {
  timeHHMM: string | null;
  matchedText: string | null;
  timeRangeNote: string | null;
} {
  // Range like "09:00 - 10:30" or "14:00 bis 15:30 Uhr"
  const rangeMatch = text.match(
    /\b(?:von\s+)?(\d{1,2})[:.](\d{2})\s*(?:-|–|—|bis)\s*(\d{1,2})[:.](\d{2})(?:\s*uhr)?\b/i
  );
  if (rangeMatch) {
    const h1 = parseInt(rangeMatch[1], 10);
    const m1 = parseInt(rangeMatch[2], 10);
    const h2 = parseInt(rangeMatch[3], 10);
    const m2 = parseInt(rangeMatch[4], 10);
    if (h1 <= 23 && m1 <= 59 && h2 <= 23 && m2 <= 59) {
      const start = `${String(h1).padStart(2, '0')}:${String(m1).padStart(2, '0')}`;
      const end = `${String(h2).padStart(2, '0')}:${String(m2).padStart(2, '0')}`;
      return {
        timeHHMM: start,
        matchedText: rangeMatch[0],
        timeRangeNote: `Zeitraum: ${start}–${end} Uhr`,
      };
    }
  }

  // Standard "14:30", "14:30 Uhr", "um 14.30 Uhr"
  const colonMatch = text.match(/\b(?:um\s+|ab\s+|gegen\s+)?(\d{1,2}):(\d{2})(?:\s*uhr)?\b/i);
  if (colonMatch) {
    const h = parseInt(colonMatch[1], 10);
    const m = parseInt(colonMatch[2], 10);
    if (h <= 23 && m <= 59) {
      return {
        timeHHMM: `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`,
        matchedText: colonMatch[0],
        timeRangeNote: null,
      };
    }
  }

  // "um 18 Uhr", "18.30 Uhr", "9 Uhr"
  const uhrMatch = text.match(/\b(?:um\s+|ab\s+|gegen\s+)?(\d{1,2})(?:[.,](\d{2}))?\s*uhr\b/i);
  if (uhrMatch) {
    const h = parseInt(uhrMatch[1], 10);
    const m = uhrMatch[2] ? parseInt(uhrMatch[2], 10) : 0;
    if (h <= 23 && m <= 59) {
      return {
        timeHHMM: `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`,
        matchedText: uhrMatch[0],
        timeRangeNote: null,
      };
    }
  }

  // Soft time-of-day hints
  if (/\b(?:früh|morgens|am morgen|jeden morgen)\b/i.test(text)) {
    return { timeHHMM: '08:30', matchedText: null, timeRangeNote: null };
  }
  if (/\b(?:mittags|zu mittag)\b/i.test(text)) {
    return { timeHHMM: '12:30', matchedText: null, timeRangeNote: null };
  }
  if (/\b(?:nachmittags|am nachmittag)\b/i.test(text)) {
    return { timeHHMM: '15:30', matchedText: null, timeRangeNote: null };
  }
  if (/\b(?:abends|am abend|jeden abend)\b/i.test(text)) {
    return { timeHHMM: '19:00', matchedText: null, timeRangeNote: null };
  }

  return { timeHHMM: null, matchedText: null, timeRangeNote: null };
}

function extractRecurrence(text: string): Recurrence {
  const lower = text.toLowerCase();
  if (/\b(werktags|mo\s*[-–]\s*fr|montag\s+bis\s+freitag|wochentags)\b/i.test(lower)) {
    return 'weekdays';
  }
  if (/\b(täglich|taeglich|jeden\s+tag|jeden\s+morgen|jeden\s+abend|every\s+day|daily)\b/i.test(lower)) {
    return 'daily';
  }
  if (
    /\b(wöchentlich|woechentlich|jede\s+woche|weekly|jeden\s+(montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag))\b/i.test(
      lower
    )
  ) {
    return 'weekly';
  }
  if (/\b(monatlich|jeden\s+monat|monthly)\b/i.test(lower)) {
    return 'monthly';
  }
  return 'none';
}

function extractPriority(text: string): Priority {
  const lower = text.toLowerCase();
  if (
    /\b(dringend|sehr\s+wichtig|wichtig|prio\s*:?\s*(hoch|high|1)|priorität\s*:?\s*hoch|asap|urgent)\b/i.test(
      lower
    ) ||
    /!!+/.test(text)
  ) {
    return 'high';
  }
  if (
    /\b(niedrig|optional|nebenbei|wenn\s+zeit|prio\s*:?\s*(niedrig|low|3)|priorität\s*:?\s*niedrig)\b/i.test(
      lower
    )
  ) {
    return 'low';
  }
  return 'medium';
}

function cleanLocationValue(raw: string): string {
  return raw
    .replace(/^(?:in\s+der|in\s+den|in\s+dem|im|in|bei\s+der|bei\s+den|beim|bei|am|an\s+der|auf\s+der|auf\s+dem|auf|zum|zur)\s+/i, '')
    .replace(/[,;.|()[\]]+$/g, '')
    .replace(/\s+(?:um|am|ab|gegen|heute|morgen|übermorgen|wichtig|dringend|täglich).*$/i, '')
    .trim();
}

function extractLocation(text: string): { location: string; matchedText: string | null } {
  // 1. Explicit labels: "Ort: ...", "Wo: ...", "Location: ...", "Adresse: ..."
  const explicitMatch = text.match(
    /(?:^|[\s,(|•·-])(?:ort|wo|location|adresse|treffpunkt)\s*:\s*([^,\n|;()]+?)(?=$|[,|;)\n]|\s+(?:prio|priorität|notiz|hinweis|wann)\s*:)/i
  );
  if (explicitMatch && explicitMatch[1].trim().length >= 2) {
    return {
      location: explicitMatch[1].trim(),
      matchedText: explicitMatch[0],
    };
  }

  // 2. "@Location" shorthand (e.g. "@Rewe", "@Uni", "@Büro", "@Fitnessstudio")
  const atMatch = text.match(/(?:^|\s)@([A-Za-zÄÖÜäöüß0-9][A-Za-zÄÖÜäöüß0-9\s.-]{1,28}?)(?=$|[,;|)\n]|\s+(?:um|am|heute|morgen|wichtig))/i);
  if (atMatch) {
    return {
      location: atMatch[1].trim(),
      matchedText: atMatch[0],
    };
  }

  // 3. Parenthetical place like "(Fitnessstudio)" or "(Innenstadt)" when not a date/time/priority
  const parenMatches = [...text.matchAll(/\(([^()]{2,40})\)/g)];
  for (const pm of parenMatches) {
    const inner = pm[1].trim();
    if (
      /^(?:ort|wo)\s*:/i.test(inner)
    ) {
      return {
        location: inner.replace(/^(?:ort|wo)\s*:\s*/i, '').trim(),
        matchedText: pm[0],
      };
    }
  }

  // 4. Direct place words ("zuhause", "zu Hause", "Homeoffice")
  const directHome = text.match(/\b(zu\s*hause|homeoffice|home\s*office)\b/i);
  if (directHome) {
    const val = directHome[1].toLowerCase().includes('home') ? 'Homeoffice' : 'Zuhause';
    return { location: val, matchedText: directHome[0] };
  }

  // 5. German natural prepositional phrases for places ("im Fitnessstudio", "bei Rewe", "in der Innenstadt", "beim Zahnarzt", "am Bahnhof", "in der Uni")
  const prepRegex =
    /\b((?:im|in\s+der|in\s+dem|bei\s+der|beim|bei|am|an\s+der|auf\s+der|auf\s+dem)\s+(?:[A-ZÄÖÜ][A-Za-zÄÖÜäöüß0-9.&-]*(?:\s+(?:[A-ZÄÖÜ][A-Za-zÄÖÜäöüß0-9.&-]*|Dr\.|St\.|am|im|der|des|von)){0,3}|fitnessstudio|gym|büro|buero|park|supermarkt|bahnhof|stadt|innenstadt|uni|universität|schule|arbeit|praxis|klinik|café|cafe|restaurant|kino|bibliothek|apotheke|post|bank|küche|wohnung|garten))\b/;
  const prepMatch = text.match(prepRegex);
  if (prepMatch) {
    const candidate = prepMatch[1];
    // Avoid mistaking weekdays/months/time words for places ("am Montag", "im Dezember", "am Morgen")
    const isTemporal =
      /\b(montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag|morgen|abend|mittag|nachmittag|wochenende|januar|februar|märz|april|mai|juni|juli|august|september|oktober|november|dezember)\b/i.test(
        candidate
      );
    if (!isTemporal) {
      const cleaned = cleanLocationValue(candidate);
      if (cleaned.length >= 2) {
        return { location: cleaned, matchedText: prepMatch[0] };
      }
    }
  }

  return { location: '', matchedText: null };
}

function isHeadingDateLine(line: string): { isHeading: boolean; dateISO: string | null } {
  const stripped = line.replace(/^#+\s*/, '').replace(/\*\*/g, '').replace(/:$/, '').trim();
  if (!stripped || stripped.length > 48) return { isHeading: false, dateISO: null };

  // Starts with markdown heading or looks like a standalone day header ("Montag, 21.12.", "Morgen", "Tag 1 - Heute")
  const hasHeadingSyntax = /^#{1,4}\s+/.test(line) || /^\*\*[^*]+\*\*:?$/.test(line.trim()) || /:$/.test(line.trim());
  const { dateISO, matchedText } = extractDate(stripped);

  if (dateISO && matchedText) {
    const remainder = stripped
      .replace(matchedText, '')
      .replace(/[\s,–—\-()|:•]+/g, '')
      .replace(/tag\s*\d+/gi, '')
      .trim();
    if (hasHeadingSyntax || remainder.length <= 4) {
      return { isHeading: true, dateISO };
    }
  }

  return { isHeading: false, dateISO: null };
}

function isIntroOrOutroChatter(line: string): boolean {
  const lower = line.toLowerCase().trim();
  if (!lower) return true;
  if (/^[-=*_]{3,}$/.test(lower)) return true;
  if (/^\|[\s:-]+\|/.test(lower)) return true; // Markdown table separator row
  if (
    /^(hier ist|gerne!|klar!|natürlich!|ich habe|viel erfolg|wenn du möchtest|sag mir bescheid|möchtest du|lass mich wissen|zusammenfassung|überblick|tagesplan|wochenplan)/i.test(
      lower
    ) &&
    !/\d{1,2}[:.]\d{2}/.test(lower)
  ) {
    return true;
  }
  return false;
}

function cleanTaskTitle(
  rawLine: string,
  removals: Array<string | null>
): string {
  let title = rawLine
    .replace(/^\s*(?:[-*•–—]|\d+[.)]|\[[ xX]?\]|✅|⬜|📌|🕒|📍|🗓️|🔔|⚡)\s*/g, '')
    .replace(/\*\*/g, '')
    .replace(/__/g, '')
    .replace(/`/g, '')
    .trim();

  // Remove explicit metadata blocks (Ort:, Wo:, Priorität:, Wann:, Notiz:)
  title = title
    .replace(/(?:^|[\s|·,(])(?:notiz|notizen|hinweis|details)\s*:\s*[^|\n)]+/gi, ' ')
    .replace(/(?:^|[\s|·,(])(?:ort|wo|location|adresse|treffpunkt|priorität|prio|kategorie|wann)\s*:\s*[^|,\n)]+/gi, ' ')
    .replace(/\(?\b(?:prio|priorität)\s*:?\s*(?:hoch|mittel|niedrig)\b\)?/gi, ' ')
    .replace(/\(\s*(?:sehr\s+wichtig|wichtig|dringend|optional|niedrig|täglich|taeglich|wöchentlich|woechentlich|monatlich|werktags|mo\s*[-–]\s*fr)\s*\)/gi, ' ')
    .replace(/!{2,}/g, '');

  // Strip leading time/date prefix if separated by dash/colon (e.g. "09:00 - Zahnarzt")
  for (const rem of removals) {
    if (!rem) continue;
    // Only strip date/time tokens if removing them still leaves meaningful title words
    const escaped = rem.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const candidate = title.replace(new RegExp(escaped, 'i'), ' ').trim();
    if (candidate.replace(/[\s,–—\-:|()·]+/g, '').length >= 3) {
      title = candidate;
    }
  }

  title = title
    .replace(/^[\s,–—\-:|·()]+/, '')
    .replace(/[\s,–—\-:|·(]+$/, '')
    .replace(/\(\s*\)/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

  if (!title) {
    return rawLine
      .replace(/^\s*(?:[-*•–—]|\d+[.)])\s*/, '')
      .replace(/\*\*/g, '')
      .trim();
  }

  return title.charAt(0).toUpperCase() + title.slice(1);
}

/**
 * Parses structured key-value blocks like:
 * Aufgabe: Zahnarzt
 * Wann: Morgen 15:00
 * Wo: Innenstadt
 */
function tryParseStructuredBlocks(rawText: string, categories: Category[]): ParsedDraftTask[] | null {
  const blockStarter = /(?:^|\n)\s*(?:[-*•]?\s*)?(?:\*\*)?(?:aufgabe|termin|titel|was|to-?do)(?:\*\*)?\s*:/i;
  if (!blockStarter.test(rawText)) return null;

  const chunks = rawText
    .split(/(?=(?:^|\n)\s*(?:[-*•]?\s*)?(?:\*\*)?(?:aufgabe|termin|titel|was|to-?do)(?:\*\*)?\s*:)/i)
    .map((c) => c.trim())
    .filter(Boolean);

  if (chunks.length === 0) return null;

  const results: ParsedDraftTask[] = [];
  chunks.forEach((chunk, idx) => {
    const titleMatch = chunk.match(/(?:aufgabe|termin|titel|was|to-?do)(?:\*\*)?\s*:\s*(.+)/i);
    if (!titleMatch) return;
    const title = titleMatch[1].replace(/\*\*/g, '').trim();
    const wannMatch = chunk.match(/(?:wann|datum|zeit|uhrzeit)(?:\*\*)?\s*:\s*(.+)/i);
    const woMatch = chunk.match(/(?:wo|ort|adresse|location|treffpunkt)(?:\*\*)?\s*:\s*(.+)/i);
    const prioMatch = chunk.match(/(?:prio|priorität)(?:\*\*)?\s*:\s*(.+)/i);
    const notizMatch = chunk.match(/(?:notiz|notizen|details|info|hinweis)(?:\*\*)?\s*:\s*(.+)/i);
    const katMatch = chunk.match(/(?:kategorie|bereich)(?:\*\*)?\s*:\s*(.+)/i);

    const temporalSource = `${wannMatch?.[1] ?? ''} ${chunk}`;
    const { dateISO } = extractDate(temporalSource);
    const { timeHHMM, timeRangeNote } = extractTime(temporalSource);
    const location = woMatch
      ? woMatch[1].replace(/\*\*/g, '').trim()
      : extractLocation(chunk).location;
    const priority = extractPriority(prioMatch?.[1] ?? chunk);
    const recurrence = extractRecurrence(temporalSource);
    const categoryId = inferCategoryId(`${katMatch?.[1] ?? ''} ${title} ${location}`, categories);
    const notesParts = [notizMatch?.[1]?.replace(/\*\*/g, '').trim(), timeRangeNote].filter(Boolean);

    results.push({
      draftId: `block-${Date.now()}-${idx}`,
      selected: true,
      confidence: 'high',
      title,
      dueDate: dateISO ?? (recurrence !== 'none' ? getTodayISO() : null),
      dueTime: timeHHMM,
      location,
      priority,
      recurrence,
      categoryId,
      notes: notesParts.join(' · '),
      reminderEnabled: Boolean(timeHHMM),
    });
  });

  return results.length > 0 ? results : null;
}

export function parseTextOfflineNLP(rawText: string, categories: Category[]): ParsedDraftTask[] {
  const normalized = rawText.replace(/\r\n/g, '\n').trim();
  if (!normalized) return [];

  // 1. Check for explicit multi-line structured blocks (Aufgabe: / Wann: / Wo:)
  const blockResult = tryParseStructuredBlocks(normalized, categories);
  if (blockResult) return blockResult;

  const lines = normalized.split('\n');
  const results: ParsedDraftTask[] = [];
  let inheritedDateISO: string | null = null;

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i].trim();
    if (!rawLine || isIntroOrOutroChatter(rawLine)) continue;

    // Check if this line is a Day/Date section heading from ChatGPT (e.g. "### Morgen (18.12.)")
    const heading = isHeadingDateLine(rawLine);
    if (heading.isHeading) {
      inheritedDateISO = heading.dateISO;
      continue;
    }

    // Handle Markdown table rows: "| 14:00 | Zahnarzt | Innenstadt |"
    let workingLine = rawLine;
    if (rawLine.startsWith('|') && rawLine.endsWith('|')) {
      const cells = rawLine
        .split('|')
        .map((c) => c.trim())
        .filter(Boolean);
      if (cells.length === 0) continue;
      // Skip table header rows
      if (cells.every((c) => /^(zeit|uhrzeit|datum|wann|aufgabe|aktivität|ort|wo|priorität|notiz|kategorie)$/i.test(c))) {
        continue;
      }
      workingLine = cells.join(' · ');
    }

    // Extract explicit inline note ("Notiz: ..." or "Hinweis: ...")
    let inlineNote = '';
    const noteMatch = workingLine.match(/(?:notiz|hinweis|details)\s*:\s*([^|\n]+)/i);
    if (noteMatch) {
      inlineNote = noteMatch[1].replace(/\*\*/g, '').trim();
    }

    const { dateISO, matchedText: dateToken } = extractDate(workingLine);
    const { timeHHMM, matchedText: timeToken, timeRangeNote } = extractTime(workingLine);
    const { location, matchedText: locationToken } = extractLocation(workingLine);
    const recurrence = extractRecurrence(workingLine);
    const priority = extractPriority(workingLine);

    const finalDate = dateISO ?? inheritedDateISO ?? (recurrence !== 'none' || timeHHMM ? getTodayISO() : null);

    // Only remove explicit location tags/prefixes from title, keep natural verbs intact
    const shouldStripLoc =
      Boolean(locationToken) &&
      (/(?:ort|wo|location|adresse|treffpunkt)\s*:/i.test(locationToken ?? '') ||
        (locationToken ?? '').trim().startsWith('@') ||
        (locationToken ?? '').trim().startsWith('('));

    const title = cleanTaskTitle(workingLine, [
      dateToken,
      timeToken,
      shouldStripLoc ? locationToken : null,
      noteMatch?.[0] ?? null,
    ]);

    if (!title || title.length < 2) continue;

    const categoryId = inferCategoryId(`${title} ${location} ${inlineNote}`, categories);
    const notesCombined = [inlineNote, timeRangeNote].filter(Boolean).join(' · ');

    results.push({
      draftId: `nlp-${Date.now()}-${results.length}`,
      selected: true,
      confidence: dateISO || timeHHMM || location ? 'high' : 'medium',
      title,
      dueDate: finalDate,
      dueTime: timeHHMM,
      location,
      priority,
      recurrence,
      categoryId,
      notes: notesCombined,
      reminderEnabled: Boolean(timeHHMM),
    });
  }

  return results;
}

/**
 * Main entry point: runs either Pixel On-Device KI (Gemini Nano if available and requested)
 * or the instant built-in Offline-NLP engine. Never makes any cloud/network call.
 */
export async function analyzeTextLocally(
  rawText: string,
  categories: Category[],
  preferPixelNano = true
): Promise<{ tasks: ParsedDraftTask[]; usedEngine: LocalEngineMode }> {
  if (preferPixelNano) {
    const nanoTasks = await parseWithPixelNano(rawText, categories);
    if (nanoTasks && nanoTasks.length > 0) {
      return { tasks: nanoTasks, usedEngine: 'pixel-nano' };
    }
  }

  return {
    tasks: parseTextOfflineNLP(rawText, categories),
    usedEngine: 'offline-nlp',
  };
}

export const SAMPLE_CHATGPT_TEXT = `### Heute
- 09:30 - Zahnarzttermin in der Innenstadt (wichtig)
- 14:00 - Einkaufen bei Rewe · Notiz: Haferflocken, Gemüse, Kaffee
- 18:00 - 45 Min Training im Fitnessstudio (täglich)

### Morgen
- 10:00 - Projekt-Präsentation vorbereiten im Büro (Prio hoch)
- 19:30 - Abendessen mit Lukas bei Vapiano`;
