import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Check,
  ClipboardPaste,
  Cpu,
  Eraser,
  FileText,
  MapPin,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { TaskInput } from '../store/useTodoStore';
import { Category, Priority, Recurrence } from '../types/todo';
import {
  analyzeTextLocally,
  detectLocalAIStatus,
  LocalAIStatus,
  LocalEngineMode,
  ParsedDraftTask,
  parseTextOfflineNLP,
  SAMPLE_CHATGPT_TEXT,
} from '../utils/localAIParser';

interface SmartImportSheetProps {
  open: boolean;
  categories: Category[];
  onClose: () => void;
  onImportTasks: (tasks: TaskInput[]) => void;
}

export const SmartImportSheet: React.FC<SmartImportSheetProps> = ({
  open,
  categories,
  onClose,
  onImportTasks,
}) => {
  const [inputText, setInputText] = useState('');
  const [drafts, setDrafts] = useState<ParsedDraftTask[]>([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [usedEngine, setUsedEngine] = useState<LocalEngineMode | null>(null);
  const [aiStatus, setAiStatus] = useState<LocalAIStatus>({
    pixelNanoAvailable: false,
    pixelNanoState: 'unavailable',
    label: 'Lokale Offline-KI (100 % auf deinem Gerät)',
  });
  const [pasteNotice, setPasteNotice] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const debounceRef = useRef<number | null>(null);
  const userEditedDraftsRef = useRef(false);

  useEffect(() => {
    if (!open) return;
    let active = true;
    detectLocalAIStatus().then((status) => {
      if (active) setAiStatus(status);
    });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      active = false;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  const runAnalysis = useCallback(
    async (sourceText: string, usePixelIfReady = false) => {
      const trimmed = sourceText.trim();
      if (!trimmed) {
        setDrafts([]);
        setUsedEngine(null);
        return;
      }

      // 1. Instant 0ms offline parse so tasks appear IMMEDIATELY on Android/Pixel
      const instantTasks = parseTextOfflineNLP(trimmed, categories);
      userEditedDraftsRef.current = false;
      setDrafts(instantTasks);
      setUsedEngine('offline-nlp');

      // 2. If Pixel On-Device Gemini Nano is already downloaded & explicitly requested, refine cleanly
      if (usePixelIfReady && aiStatus.pixelNanoAvailable) {
        setIsAnalyzing(true);
        try {
          const refined = await analyzeTextLocally(trimmed, categories, true);
          if (!userEditedDraftsRef.current && refined.tasks.length > 0) {
            setDrafts(refined.tasks);
            setUsedEngine(refined.usedEngine);
          }
        } finally {
          setIsAnalyzing(false);
        }
      }
    },
    [categories, aiStatus.pixelNanoAvailable]
  );

  // Auto-parse smoothly whenever the user types or pastes text
  const handleTextChange = (nextText: string) => {
    setInputText(nextText);
    setPasteNotice(null);
    if (debounceRef.current) {
      window.clearTimeout(debounceRef.current);
    }
    if (!nextText.trim()) {
      setDrafts([]);
      setUsedEngine(null);
      return;
    }
    debounceRef.current = window.setTimeout(() => {
      runAnalysis(nextText, false);
    }, 240);
  };

  // Native paste event fires reliably on Android WebView & Gboard clipboard bar!
  const handleNativePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    setPasteNotice(null);
    const pasted = e.clipboardData?.getData('text/plain');
    if (pasted && pasted.trim()) {
      const el = e.currentTarget;
      const start = el.selectionStart ?? inputText.length;
      const end = el.selectionEnd ?? inputText.length;
      const combined = inputText.slice(0, start) + pasted + inputText.slice(end);
      // Let browser finish paste or apply immediately + trigger instant analysis
      window.setTimeout(() => {
        const currentVal = textareaRef.current?.value ?? combined;
        setInputText(currentVal);
        runAnalysis(currentVal, aiStatus.pixelNanoAvailable);
      }, 20);
    }
  };

  useEffect(() => {
    return () => {
      if (debounceRef.current) window.clearTimeout(debounceRef.current);
    };
  }, []);

  const handlePasteButton = async () => {
    setPasteNotice(null);
    try {
      if (navigator.clipboard && typeof navigator.clipboard.readText === 'function') {
        const text = await navigator.clipboard.readText();
        if (text && text.trim()) {
          setInputText(text);
          await runAnalysis(text, aiStatus.pixelNanoAvailable);
          return;
        }
        setPasteNotice('Deine Zwischenablage ist aktuell leer.');
        return;
      }
    } catch {
      // Android WebView / APK often restricts direct clipboard.readText() for privacy
    }

    // Focus textarea so the Pixel keyboard / Gboard clipboard strip opens immediately
    textareaRef.current?.focus();
    setPasteNotice(
      'Tippe einfach ins Feld oben (lange drücken → Einfügen) oder nutze die Zwischenablage deiner Pixel-Tastatur – der Text wird automatisch erkannt.'
    );
  };

  const handleLoadSample = async () => {
    setPasteNotice(null);
    setInputText(SAMPLE_CHATGPT_TEXT);
    await runAnalysis(SAMPLE_CHATGPT_TEXT, false);
  };

  const handleClear = () => {
    setInputText('');
    setDrafts([]);
    setUsedEngine(null);
    setPasteNotice(null);
    textareaRef.current?.focus();
  };

  const updateDraft = (draftId: string, partial: Partial<ParsedDraftTask>) => {
    userEditedDraftsRef.current = true;
    setDrafts((prev) =>
      prev.map((d) => (d.draftId === draftId ? { ...d, ...partial } : d))
    );
  };

  const removeDraft = (draftId: string) => {
    userEditedDraftsRef.current = true;
    setDrafts((prev) => prev.filter((d) => d.draftId !== draftId));
  };

  const selectedDrafts = drafts.filter((d) => d.selected && d.title.trim().length > 0);

  const handleConfirmImport = () => {
    // Even if user tapped "Übernehmen" before debounce finished, parse immediately so it NEVER fails
    let itemsToImport = selectedDrafts;
    if (itemsToImport.length === 0 && inputText.trim()) {
      const immediate = parseTextOfflineNLP(inputText.trim(), categories);
      itemsToImport = immediate.filter((d) => d.title.trim().length > 0);
    }

    if (itemsToImport.length === 0) return;

    onImportTasks(
      itemsToImport.map((d) => ({
        title: d.title,
        notes: d.notes,
        priority: d.priority,
        categoryId: d.categoryId,
        dueDate: d.dueDate,
        dueTime: d.dueTime,
        location: d.location,
        recurrence: d.recurrence,
        reminderEnabled: Boolean(d.dueTime) && d.reminderEnabled,
      }))
    );
    setInputText('');
    setDrafts([]);
    setUsedEngine(null);
    setPasteNotice(null);
    onClose();
  };

  const canImport = selectedDrafts.length > 0 || inputText.trim().length >= 2;

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="smart-import-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/65 backdrop-blur-xs"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.98 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 flex max-h-[90dvh] w-full flex-col overflow-hidden rounded-t-3xl border border-slate-200 bg-white dark:border-white/[0.08] dark:bg-[#131519] sm:max-w-2xl sm:rounded-2xl"
          >
            {/* Mobile grab handle */}
            <div className="mx-auto mt-2.5 h-1.5 w-10 shrink-0 rounded-full bg-slate-200 dark:bg-white/[0.14] sm:hidden" />

            {/* Header */}
            <div className="flex shrink-0 items-start justify-between gap-3 border-b border-slate-200/75 px-5 py-3.5 dark:border-white/[0.06]">
              <div>
                <h2
                  id="smart-import-title"
                  className="font-display text-base font-semibold text-slate-900 dark:text-[#F2F4F7]"
                >
                  Lokaler KI-Textimport
                </h2>
                <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500 dark:text-[#8E96A4]">
                  <Cpu className="h-3.5 w-3.5 shrink-0 text-[#5E8BFF]" aria-hidden="true" />
                  <span>{aiStatus.label}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Schließen"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-white/[0.06] dark:hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 space-y-5 overflow-y-auto overscroll-contain px-5 py-4">
              {/* Text Input Area */}
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="smart-import-textarea"
                    className="text-xs font-medium text-slate-600 dark:text-[#9BA3B0]"
                  >
                    ChatGPT-Plan oder Text hier einfügen
                  </label>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handlePasteButton}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-white/[0.09] dark:text-[#D5DBE3] dark:hover:bg-white/[0.05] whitespace-nowrap"
                    >
                      <ClipboardPaste className="h-3.5 w-3.5" />
                      Einfügen
                    </button>
                    <button
                      type="button"
                      onClick={handleLoadSample}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-white/[0.09] dark:text-[#D5DBE3] dark:hover:bg-white/[0.05] whitespace-nowrap"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      Beispiel
                    </button>
                    {inputText && (
                      <button
                        type="button"
                        onClick={handleClear}
                        aria-label="Textfeld leeren"
                        className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-xs font-medium text-slate-500 transition-colors hover:bg-slate-50 dark:border-white/[0.09] dark:text-[#8E96A4] dark:hover:bg-white/[0.05]"
                      >
                        <Eraser className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <textarea
                  ref={textareaRef}
                  id="smart-import-textarea"
                  rows={5}
                  value={inputText}
                  onChange={(e) => handleTextChange(e.target.value)}
                  onPaste={handleNativePaste}
                  placeholder={`Text aus ChatGPT kopieren und hier einfügen…\n\nBeispiel:\n- Morgen 15:30 Zahnarzt in der Innenstadt (wichtig)\n- Freitag 19:00 Abendessen bei Vapiano`}
                  className="mt-2 w-full resize-y rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 text-[15px] leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-[#5E8BFF] focus:bg-white focus:outline-none dark:border-white/[0.08] dark:bg-[#0E1014] dark:text-[#F2F4F7] dark:placeholder:text-[#636B78] dark:focus:bg-[#11141B]"
                />

                {pasteNotice && (
                  <p className="mt-2 text-xs leading-relaxed text-[#E5A93C]">{pasteNotice}</p>
                )}

                <div className="mt-2.5 flex items-center justify-between gap-3">
                  <p className="text-[11.5px] text-slate-500 dark:text-[#78808E]">
                    Erkennt automatisch Was, Wann, Wo (Ort), Priorität & Wiederholung – live beim Einfügen.
                  </p>
                  <button
                    type="button"
                    disabled={!inputText.trim() || isAnalyzing}
                    onClick={() => runAnalysis(inputText, aiStatus.pixelNanoAvailable)}
                    className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 text-xs font-medium text-white transition-all hover:bg-slate-800 disabled:opacity-40 dark:bg-white/[0.1] dark:hover:bg-white/[0.16] whitespace-nowrap"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-[#5E8BFF]" />
                    <span>{isAnalyzing ? 'Prüfe…' : 'Neu erkennen'}</span>
                  </button>
                </div>
              </div>

              {/* Extracted Drafts Preview */}
              {drafts.length > 0 && (
                <div className="space-y-3 border-t border-slate-200/75 pt-4 dark:border-white/[0.06]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-[#F2F4F7] tabular-nums">
                      Erkannte Aufgaben ({selectedDrafts.length} von {drafts.length})
                    </h3>
                    {usedEngine && (
                      <span className="text-xs text-slate-500 dark:text-[#8E96A4]">
                        {usedEngine === 'pixel-nano'
                          ? 'Pixel On-Device KI'
                          : 'Lokale Offline-Erkennung'}
                      </span>
                    )}
                  </div>

                  <div className="space-y-3">
                    {drafts.map((draft) => (
                      <div
                        key={draft.draftId}
                        className={`rounded-xl border p-3.5 transition-colors ${
                          draft.selected
                            ? 'border-slate-200 bg-slate-50/60 dark:border-white/[0.09] dark:bg-[#0E1014]'
                            : 'border-slate-200/60 bg-transparent opacity-55 dark:border-white/[0.05]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() =>
                              updateDraft(draft.draftId, { selected: !draft.selected })
                            }
                            aria-label="Aufgabe für Import auswählen"
                            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                              draft.selected
                                ? 'border-[#5E8BFF] bg-[#5E8BFF] text-white'
                                : 'border-slate-300 dark:border-white/[0.2]'
                            }`}
                          >
                            {draft.selected && <Check className="h-3.5 w-3.5 stroke-[2.8]" />}
                          </button>

                          <input
                            type="text"
                            value={draft.title}
                            onChange={(e) =>
                              updateDraft(draft.draftId, { title: e.target.value })
                            }
                            aria-label="Aufgabentitel"
                            className="min-h-[40px] flex-1 rounded-lg bg-transparent px-2 text-sm font-medium text-slate-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#5E8BFF] dark:text-[#F2F4F7] dark:focus:bg-[#161920]"
                          />

                          <button
                            type="button"
                            onClick={() => removeDraft(draft.draftId)}
                            aria-label="Entwurf entfernen"
                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-red-500/10 hover:text-[#EF6461]"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>

                        <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-3">
                          <input
                            type="date"
                            value={draft.dueDate ?? ''}
                            onChange={(e) =>
                              updateDraft(draft.draftId, { dueDate: e.target.value || null })
                            }
                            aria-label="Datum"
                            className="font-mono-num min-h-[40px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-800 focus:border-[#5E8BFF] focus:outline-none dark:border-white/[0.08] dark:bg-[#15181F] dark:text-[#E2E6EC]"
                          />

                          <input
                            type="time"
                            value={draft.dueTime ?? ''}
                            onChange={(e) =>
                              updateDraft(draft.draftId, {
                                dueTime: e.target.value || null,
                                reminderEnabled: Boolean(e.target.value),
                              })
                            }
                            aria-label="Uhrzeit"
                            className="font-mono-num min-h-[40px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-800 focus:border-[#5E8BFF] focus:outline-none dark:border-white/[0.08] dark:bg-[#15181F] dark:text-[#E2E6EC]"
                          />

                          <div className="relative col-span-2 flex items-center sm:col-span-1">
                            <MapPin
                              className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-slate-400 dark:text-[#6B7380]"
                              aria-hidden="true"
                            />
                            <input
                              type="text"
                              value={draft.location}
                              onChange={(e) =>
                                updateDraft(draft.draftId, { location: e.target.value })
                              }
                              placeholder="Ort (Wo)"
                              aria-label="Ort"
                              className="min-h-[40px] w-full rounded-lg border border-slate-200 bg-white pl-8 pr-2.5 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#5E8BFF] focus:outline-none dark:border-white/[0.08] dark:bg-[#15181F] dark:text-[#E2E6EC] dark:placeholder:text-[#636B78]"
                            />
                          </div>
                        </div>

                        <div className="mt-2 grid grid-cols-3 gap-2">
                          <select
                            value={draft.priority}
                            onChange={(e) =>
                              updateDraft(draft.draftId, {
                                priority: e.target.value as Priority,
                              })
                            }
                            aria-label="Priorität"
                            className="min-h-[38px] rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-700 focus:border-[#5E8BFF] focus:outline-none dark:border-white/[0.08] dark:bg-[#15181F] dark:text-[#D5DBE3]"
                          >
                            <option value="high">Prio Hoch</option>
                            <option value="medium">Prio Mittel</option>
                            <option value="low">Prio Niedrig</option>
                          </select>

                          <select
                            value={draft.categoryId ?? ''}
                            onChange={(e) =>
                              updateDraft(draft.draftId, {
                                categoryId: e.target.value || null,
                              })
                            }
                            aria-label="Kategorie"
                            className="min-h-[38px] rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-700 focus:border-[#5E8BFF] focus:outline-none dark:border-white/[0.08] dark:bg-[#15181F] dark:text-[#D5DBE3]"
                          >
                            <option value="">Ohne Kategorie</option>
                            {categories.map((cat) => (
                              <option key={cat.id} value={cat.id}>
                                {cat.name}
                              </option>
                            ))}
                          </select>

                          <select
                            value={draft.recurrence}
                            onChange={(e) =>
                              updateDraft(draft.draftId, {
                                recurrence: e.target.value as Recurrence,
                              })
                            }
                            aria-label="Wiederholung"
                            className="min-h-[38px] rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-700 focus:border-[#5E8BFF] focus:outline-none dark:border-white/[0.08] dark:bg-[#15181F] dark:text-[#D5DBE3]"
                          >
                            <option value="none">Einmalig</option>
                            <option value="daily">Täglich</option>
                            <option value="weekdays">Mo–Fr</option>
                            <option value="weekly">Wöchentlich</option>
                            <option value="monthly">Monatlich</option>
                          </select>
                        </div>

                        {draft.notes && (
                          <input
                            type="text"
                            value={draft.notes}
                            onChange={(e) =>
                              updateDraft(draft.draftId, { notes: e.target.value })
                            }
                            placeholder="Notiz"
                            aria-label="Notiz"
                            className="mt-2 min-h-[36px] w-full rounded-lg border border-slate-200/80 bg-white px-2.5 text-xs text-slate-600 focus:border-[#5E8BFF] focus:outline-none dark:border-white/[0.06] dark:bg-[#15181F] dark:text-[#9BA3B0]"
                          />
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {usedEngine && drafts.length === 0 && inputText.trim().length > 0 && (
                <div className="rounded-xl border border-slate-200/80 p-4 text-center text-xs text-slate-500 dark:border-white/[0.07] dark:text-[#8E96A4]">
                  Schreibe jede Aufgabe am besten in eine eigene Zeile (z. B. mit Uhrzeit oder Ort).
                </div>
              )}
            </div>

            {/* Sticky Bottom Footer */}
            <div className="flex shrink-0 items-center justify-between gap-3 border-t border-slate-200/75 px-5 py-3.5 pb-safe dark:border-white/[0.06]">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] rounded-xl px-4 text-sm font-medium text-slate-500 hover:bg-slate-100 dark:text-[#8E96A4] dark:hover:bg-white/[0.06]"
              >
                Schließen
              </button>

              <button
                type="button"
                disabled={!canImport}
                onClick={handleConfirmImport}
                className="min-h-[44px] flex-1 rounded-xl bg-[#5E8BFF] px-5 text-sm font-medium text-white transition-all hover:bg-[#4E7CF5] active:scale-[0.98] disabled:opacity-35 sm:flex-none"
              >
                {selectedDrafts.length > 0
                  ? `${selectedDrafts.length} ${
                      selectedDrafts.length === 1 ? 'Aufgabe' : 'Aufgaben'
                    } übernehmen`
                  : 'Aufgaben übernehmen'}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
