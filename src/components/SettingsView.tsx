import React, { useRef, useState } from 'react';
import {
  Bell,
  Check,
  Copy,
  Download,
  Moon,
  Smartphone,
  Sun,
  Trash2,
  Upload,
  User,
} from 'lucide-react';
import { AppSettings } from '../types/todo';
import { getTodayISO } from '../utils/date';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsViewProps {
  settings: AppSettings;
  taskCount: number;
  categoryCount: number;
  onUpdateSettings: (partial: Partial<AppSettings>) => void;
  onExportJSON: () => string;
  onImportJSON: (jsonText: string) => { ok: boolean; message: string };
  onResetAll: () => void;
}

const APK_COMMANDS = `npm install
npm run build
npm install @capacitor/core @capacitor/cli @capacitor/android
npx cap add android
npx cap sync android
cd android && ./gradlew assembleDebug`;

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  taskCount,
  categoryCount,
  onUpdateSettings,
  onExportJSON,
  onImportJSON,
  onResetAll,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importFeedback, setImportFeedback] = useState<{ ok: boolean; message: string } | null>(
    null
  );
  const [confirmReset, setConfirmReset] = useState(false);
  const [copiedCmd, setCopiedCmd] = useState(false);
  const [apkTab, setApkTab] = useState<'local' | 'github' | 'pwa'>('local');
  const [notifHint, setNotifHint] = useState<string | null>(null);

  const handleNotificationToggle = async () => {
    if (settings.notificationsEnabled) {
      onUpdateSettings({ notificationsEnabled: false });
      setNotifHint(null);
      return;
    }

    if (typeof Notification === 'undefined') {
      setNotifHint(
        'System-Benachrichtigungen werden von diesem Browser nicht unterstützt. In-App-Erinnerungen bleiben aktiv.'
      );
      onUpdateSettings({ notificationsEnabled: true });
      return;
    }

    if (Notification.permission === 'granted') {
      onUpdateSettings({ notificationsEnabled: true });
      setNotifHint('Lokale Benachrichtigungen sind aktiviert.');
      return;
    }

    if (Notification.permission === 'denied') {
      setNotifHint(
        'Benachrichtigungen sind im Browser blockiert. Bitte erlaube sie in den Website-/App-Einstellungen.'
      );
      return;
    }

    const permission = await Notification.requestPermission();
    if (permission === 'granted') {
      onUpdateSettings({ notificationsEnabled: true });
      setNotifHint('Lokale Benachrichtigungen wurden erfolgreich erlaubt.');
    } else {
      setNotifHint('Berechtigung nicht erteilt. In-App-Erinnerungen funktionieren weiterhin.');
    }
  };

  const handleDownloadBackup = () => {
    const content = onExportJSON();
    const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `klarheit-backup-${getTodayISO()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setImportFeedback({ ok: true, message: 'Lokales Backup wurde heruntergeladen.' });
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const result = onImportJSON(text);
      setImportFeedback(result);
    } catch {
      setImportFeedback({ ok: false, message: 'Datei konnte nicht gelesen werden.' });
    } finally {
      e.target.value = '';
    }
  };

  const copyCommands = async () => {
    try {
      await navigator.clipboard.writeText(APK_COMMANDS);
      setCopiedCmd(true);
      window.setTimeout(() => setCopiedCmd(false), 2000);
    } catch {
      // Clipboard may be unavailable in restricted contexts
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-[26px] font-semibold tracking-tight text-slate-900 dark:text-[#F5F7FA] sm:text-[30px]">
          Einstellungen
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-[#8E96A4]">
          Persönliche Anpassung, lokale Datensicherung und Android-APK-Export
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Column: Profile, Theme, Notifications, Backup */}
        <div className="space-y-6 lg:col-span-6">
          {/* Personal Greeting */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/[0.07] dark:bg-[#131519]">
            <div className="flex items-center gap-2.5">
              <User className="h-4 w-4 text-slate-500 dark:text-[#8E96A4]" aria-hidden="true" />
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-[#F2F4F7]">
                Persönliche Begrüßung
              </h2>
            </div>
            <p className="mt-1.5 text-xs text-slate-500 dark:text-[#8E96A4]">
              Wird ausschließlich lokal auf deinem Gerät gespeichert. Kein Konto, kein Login.
            </p>
            <input
              type="text"
              value={settings.userName}
              onChange={(e) => onUpdateSettings({ userName: e.target.value })}
              placeholder="Dein Vorname (optional)"
              maxLength={32}
              aria-label="Dein Vorname für die Begrüßung"
              className="mt-3.5 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#5E8BFF] focus:bg-white focus:outline-none dark:border-white/[0.08] dark:bg-[#0E1014] dark:text-[#F2F4F7] dark:placeholder:text-[#636B78] dark:focus:bg-[#11141B]"
            />
          </section>

          {/* Appearance & Notifications */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/[0.07] dark:bg-[#131519]">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-[#F2F4F7]">
              Darstellung & Erinnerungen
            </h2>

            <div className="mt-4 space-y-4">
              {/* Theme Switch */}
              <div className="flex items-center justify-between gap-4 border-b border-slate-200/75 pb-4 dark:border-white/[0.06]">
                <div>
                  <p className="text-sm font-medium text-slate-900 dark:text-[#F2F4F7]">
                    Farbschema
                  </p>
                  <p className="text-xs text-slate-500 dark:text-[#8E96A4]">
                    Dark Mode ist als augenschonender Standard voreingestellt
                  </p>
                </div>

                <div className="flex shrink-0 items-center rounded-xl bg-slate-100 p-1 dark:bg-[#0E1014]">
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ theme: 'dark' })}
                    className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                      settings.theme === 'dark'
                        ? 'bg-[#1D212A] text-white shadow-xs'
                        : 'text-slate-500 hover:text-slate-900 dark:text-[#8E96A4]'
                    }`}
                  >
                    <Moon className="h-3.5 w-3.5" />
                    Dunkel
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ theme: 'light' })}
                    className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                      settings.theme === 'light'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-500 hover:text-slate-900 dark:text-[#8E96A4] dark:hover:text-white'
                    }`}
                  >
                    <Sun className="h-3.5 w-3.5" />
                    Hell
                  </button>
                </div>
              </div>

              {/* Notifications Switch */}
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-start gap-2.5">
                  <Bell className="mt-0.5 h-4 w-4 shrink-0 text-slate-500 dark:text-[#8E96A4]" aria-hidden="true" />
                  <div>
                    <p className="text-sm font-medium text-slate-900 dark:text-[#F2F4F7]">
                      Geräte-Benachrichtigungen
                    </p>
                    <p className="text-xs text-slate-500 dark:text-[#8E96A4]">
                      Benachrichtigt lokal zur eingestellten Uhrzeit (ohne Server)
                    </p>
                    {notifHint && (
                      <p className="mt-1.5 text-xs text-[#5E8BFF]">{notifHint}</p>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.notificationsEnabled}
                  onClick={handleNotificationToggle}
                  className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
                    settings.notificationsEnabled
                      ? 'bg-[#5E8BFF]'
                      : 'bg-slate-200 dark:bg-white/[0.14]'
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${
                      settings.notificationsEnabled ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
            </div>
          </section>

          {/* Local Storage & JSON Backup */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/[0.07] dark:bg-[#131519]">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-[#F2F4F7]">
              Lokaler Speicher & Backup
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-[#8E96A4] tabular-nums">
              Aktuell lokal gespeichert: {taskCount} Aufgaben · {categoryCount} Kategorien. Alle Daten bleiben zu 100 % auf deinem Gerät.
            </p>

            <div className="mt-4 flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={handleDownloadBackup}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 dark:border-white/[0.1] dark:text-[#E2E6EC] dark:hover:bg-white/[0.05] whitespace-nowrap"
              >
                <Download className="h-4 w-4" />
                <span>Backup exportieren</span>
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 dark:border-white/[0.1] dark:text-[#E2E6EC] dark:hover:bg-white/[0.05] whitespace-nowrap"
              >
                <Upload className="h-4 w-4" />
                <span>Backup importieren</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleImportFile}
                className="hidden"
              />
            </div>

            {importFeedback && (
              <p
                className={`mt-3 text-xs font-medium ${
                  importFeedback.ok ? 'text-[#38B28B]' : 'text-[#EF6461]'
                }`}
              >
                {importFeedback.message}
              </p>
            )}

            <div className="mt-5 border-t border-slate-200/75 pt-4 dark:border-white/[0.06]">
              {confirmReset ? (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs font-medium text-[#EF6461]">
                    Wirklich alle Aufgaben unwiderruflich löschen?
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onResetAll();
                        setConfirmReset(false);
                        setImportFeedback({
                          ok: true,
                          message: 'Alle Aufgaben wurden gelöscht.',
                        });
                      }}
                      className="min-h-[38px] rounded-xl bg-[#EF6461] px-3.5 text-xs font-medium text-white hover:bg-[#DC524F]"
                    >
                      Ja, alles leeren
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className="min-h-[38px] rounded-xl border border-slate-200 px-3 text-xs font-medium text-slate-600 dark:border-white/[0.1] dark:text-[#9BA3B0]"
                    >
                      Abbrechen
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="inline-flex min-h-[40px] items-center gap-1.5 text-xs font-medium text-[#EF6461] transition-opacity hover:opacity-80"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Alle Aufgaben zurücksetzen</span>
                </button>
              )}
            </div>
          </section>
        </div>

        {/* Right Column: Android APK & Offline Installation Guide */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/[0.07] dark:bg-[#131519] lg:col-span-6 lg:self-start">
          <div className="flex items-center gap-2.5">
            <Smartphone className="h-4 w-4 text-[#5E8BFF]" aria-hidden="true" />
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-[#F2F4F7]">
              Kostenlose Android-APK & Installation
            </h2>
          </div>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-[#9BA3B0]">
            Klarheit nutzt ausschließlich kostenlose Open-Source-Technologien (React, Vite, Capacitor) und enthält bereits eine fertige <code className="font-mono-num text-xs">capacitor.config.json</code> sowie einen automatischen APK-Workflow.
          </p>

          <div className="mt-4">
            <PWAInstallButton variant="full" />
          </div>

          {/* Guide Tabs */}
          <div className="mt-5 flex items-center gap-1.5 rounded-xl bg-slate-100 p-1 dark:bg-[#0E1014]">
            <button
              type="button"
              onClick={() => setApkTab('local')}
              className={`min-h-[38px] flex-1 rounded-lg px-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                apkTab === 'local'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-[#1D212A] dark:text-white'
                  : 'text-slate-500 dark:text-[#8E96A4]'
              }`}
            >
              APK am PC bauen
            </button>
            <button
              type="button"
              onClick={() => setApkTab('github')}
              className={`min-h-[38px] flex-1 rounded-lg px-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                apkTab === 'github'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-[#1D212A] dark:text-white'
                  : 'text-slate-500 dark:text-[#8E96A4]'
              }`}
            >
              APK via GitHub (0 €)
            </button>
            <button
              type="button"
              onClick={() => setApkTab('pwa')}
              className={`min-h-[38px] flex-1 rounded-lg px-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                apkTab === 'pwa'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-[#1D212A] dark:text-white'
                  : 'text-slate-500 dark:text-[#8E96A4]'
              }`}
            >
              Direkt auf Android
            </button>
          </div>

          {apkTab === 'local' && (
            <div className="mt-4 space-y-3 text-sm leading-relaxed text-slate-600 dark:text-[#A3ACB9]">
              <ol className="space-y-2 text-[13.5px]">
                <li>1. Lade das Projekt herunter und installiere kostenlos <strong>Node.js (LTS)</strong> sowie <strong>Android Studio</strong> (inkl. Android SDK).</li>
                <li>2. Führe im Projektordner diese Befehle aus:</li>
              </ol>

              <div className="relative rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-white/[0.08] dark:bg-[#0B0C0E]">
                <button
                  type="button"
                  onClick={copyCommands}
                  className="absolute right-2.5 top-2.5 inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50 dark:border-white/[0.1] dark:bg-[#16191F] dark:text-[#D5DBE3] dark:hover:bg-[#1E222B]"
                >
                  {copiedCmd ? (
                    <>
                      <Check className="h-3 w-3 text-[#38B28B]" />
                      Kopiert
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      Kopieren
                    </>
                  )}
                </button>
                <pre className="font-mono-num overflow-x-auto pr-20 text-[12px] leading-relaxed text-slate-800 dark:text-[#D5DBE3]">
                  {APK_COMMANDS}
                </pre>
              </div>

              <ol start={3} className="space-y-2 text-[13.5px]">
                <li>3. Die fertige APK liegt unter <code className="font-mono-num text-xs text-slate-800 dark:text-white">android/app/build/outputs/apk/debug/app-debug.apk</code>.</li>
                <li>4. Kopiere die Datei per USB oder Dateimanager auf dein Android-Handy, tippe darauf und erlaube einmalig <em>„Unbekannte Apps installieren“</em>.</li>
              </ol>
            </div>
          )}

          {apkTab === 'github' && (
            <div className="mt-4 space-y-3 text-[13.5px] leading-relaxed text-slate-600 dark:text-[#A3ACB9]">
              <p>
                Du möchtest kein Android Studio installieren? Im Projekt liegt bereits die fertige Workflow-Datei <code className="font-mono-num text-xs text-slate-800 dark:text-white">.github/workflows/build-android-apk.yml</code>.
              </p>
              <ol className="space-y-2">
                <li>1. Lade das Projekt in ein kostenloses GitHub-Repository hoch (privat oder öffentlich).</li>
                <li>2. Öffne auf GitHub den Reiter <strong>Actions</strong> und starte <strong>„Build Android APK“</strong> (oder pushe auf <code className="font-mono-num text-xs">main</code>).</li>
                <li>3. Lade nach ca. 3 Minuten das fertige Artefakt <strong>klarheit-android-apk</strong> direkt auf dein Handy herunter, entpacke die ZIP-Datei und installiere die APK.</li>
              </ol>
            </div>
          )}

          {apkTab === 'pwa' && (
            <div className="mt-4 space-y-3 text-[13.5px] leading-relaxed text-slate-600 dark:text-[#A3ACB9]">
              <p>
                Für sofortige Nutzung ohne PC kannst du Klarheit als vollwertige Offline-App (PWA) direkt auf deinem Android-Smartphone installieren:
              </p>
              <ol className="space-y-2">
                <li>1. Öffne die App-URL in <strong>Google Chrome</strong> auf deinem Android-Handy.</li>
                <li>2. Tippe oben auf <strong>„Auf Handy installieren“</strong> oder im Chrome-Menü (<code className="font-mono-num text-xs">⋮</code>) auf <strong>„App installieren“</strong>.</li>
                <li>3. Klarheit erscheint mit eigenem Icon im App-Drawer, öffnet ohne Browserleiste im Vollbild und funktioniert komplett offline.</li>
              </ol>
            </div>
          )}

          <p className="mt-5 border-t border-slate-200/75 pt-3.5 text-xs text-slate-500 dark:border-white/[0.06] dark:text-[#78808E]">
            Ausführliche Schritt-für-Schritt-Anleitung (inkl. Release-Signierung) findest du zusätzlich in der Datei <code className="font-mono-num">ANDROID_APK_ANLEITUNG.md</code>.
          </p>
        </section>
      </div>
    </div>
  );
};
