import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'compact' | 'full';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'compact' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    if (variant === 'full') {
      return (
        <div className="flex items-center gap-2.5 text-sm text-[#38B28B]">
          <Smartphone className="h-4 w-4 shrink-0" />
          <span>Die App ist bereits als eigenständige App installiert.</span>
        </div>
      );
    }
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={`inline-flex items-center justify-center gap-2 rounded-xl bg-[#5E8BFF] font-medium text-white transition-all hover:bg-[#4E7CF5] active:scale-[0.98] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5E8BFF] ${
          variant === 'full' ? 'w-full px-4 py-3 text-sm min-h-[46px]' : 'px-3.5 py-2 text-xs min-h-[40px]'
        }`}
      >
        <Download className="h-4 w-4 shrink-0" />
        <span>Auf Handy installieren</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={`inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-white/[0.1] font-medium text-slate-700 dark:text-[#D5DBE3] transition-colors hover:bg-slate-100 dark:hover:bg-white/[0.06] whitespace-nowrap shrink-0 ${
            variant === 'full' ? 'w-full px-4 py-3 text-sm min-h-[46px]' : 'px-3 py-2 text-xs min-h-[40px]'
          }`}
        >
          <Smartphone className="h-4 w-4 shrink-0" />
          <span>Zum Home-Bildschirm</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
            <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 dark:border-white/[0.08] dark:bg-[#131519]">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  Auf dem Startbildschirm sichern
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Schließen"
                  className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-white/[0.06]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <ol className="mt-4 space-y-2.5 text-sm leading-relaxed text-slate-600 dark:text-[#9BA3B0]">
                <li>1. Tippe im Browser-Menü auf <strong>Teilen</strong>.</li>
                <li>2. Wähle <strong>Zum Home-Bildschirm</strong> aus.</li>
                <li>3. Bestätige mit <strong>Hinzufügen</strong> – danach läuft Klarheit komplett offline.</li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full min-h-[44px] rounded-xl bg-slate-900 py-2.5 text-sm font-medium text-white dark:bg-[#5E8BFF]"
              >
                Verstanden
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
