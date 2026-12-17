# Anleitung: Kostenlose Android-APK für „Klarheit“ erstellen & installieren

Diese App wurde speziell für die **100 % kostenlose, lokale und offline-fähige Nutzung** auf Android-Smartphones entwickelt – ohne Server, ohne Login, ohne Abonnements und ohne Werbung.

Du hast **drei kostenlose Wege**, um Klarheit auf dein Android-Handy zu bringen:

---

## Weg 1 (Am einfachsten – ohne PC & ohne Android Studio): Automatische APK über GitHub Actions (0 €)

Im Projekt ist bereits ein fertiger Workflow unter `.github/workflows/build-android-apk.yml` enthalten.

1. Erstelle ein kostenloses Konto bei [github.com](https://github.com) und lade diesen Projektordner in ein neues Repository hoch (funktioniert auch in einem **privaten** Repository).
2. Öffne auf GitHub den Tab **Actions**.
3. Wähle links den Workflow **Build Android APK** und klicke rechts auf **Run workflow**.
4. Warte ca. 2–3 Minuten, bis der grüne Haken erscheint.
5. Scrolle ganz nach unten zum Bereich **Artifacts** und lade **klarheit-android-apk** herunter.
6. Entpacke die ZIP-Datei auf deinem Android-Handy und tippe auf **`klarheit-android.apk`**, um die App direkt zu installieren.

---

## Weg 2 (Lokal am eigenen PC): Echte Android-APK mit Capacitor bauen (0 €)

### Voraussetzungen (alles kostenlos & Open Source)
- **Node.js (LTS)** – https://nodejs.org
- **Java JDK 21** (wird automatisch von Android Studio mitgebracht)
- **Android Studio** (inkl. Android SDK) – https://developer.android.com/studio

### Schritt-für-Schritt-Befehle im Terminal (im Projektordner)

```bash
# 1. Abhängigkeiten installieren & Web-App bauen
npm install
npm run build

# 2. Capacitor & Android-Plattform hinzufügen (kostenlos, Open Source)
npm install @capacitor/core @capacitor/cli @capacitor/android
npx cap add android
npx cap sync android
```

### APK erzeugen

**Option A – direkt per Kommandozeile (schnell):**
```bash
cd android
# macOS / Linux:
./gradlew assembleDebug

# Windows (PowerShell / Eingabeaufforderung):
.\gradlew.bat assembleDebug
```

Die fertige APK-Datei findest du danach hier:
`android/app/build/outputs/apk/debug/app-debug.apk`

**Option B – über Android Studio (inkl. signierter Release-APK):**
```bash
npx cap open android
```
In Android Studio:
1. Warte kurz, bis Gradle synchronisiert hat.
2. Wähle im Menü oben: **Build → Build Bundle(s) / APK(s) → Build APK(s)**.
3. Klicke auf **locate** in der Benachrichtigung unten rechts, um die `app-debug.apk` zu öffnen.

### Auf dem Android-Smartphone installieren
1. Übertrage die `.apk`-Datei per USB-Kabel, Nearby Share oder Cloud-Ordner auf dein Handy.
2. Öffne die Datei in der **Dateien-App** deines Smartphones.
3. Falls Android fragt, tippe auf **Einstellungen → Installation aus dieser Quelle zulassen**.
4. Tippe auf **Installieren**. Fertig! Deine Aufgaben bleiben dauerhaft lokal auf dem Gerät gespeichert – auch im Flugmodus.

---

## Weg 3 (Sofort in 10 Sekunden): Direkt als Offline-App (PWA) installieren (0 €)

1. Öffne die gehostete URL deiner App in **Google Chrome** auf deinem Android-Handy.
2. Tippe auf **„Auf Handy installieren“** (oder im Chrome-Menü `⋮` auf **App installieren**).
3. Chrome erstellt eine echte Android-App-Verknüpfung (WebAPK) im App-Drawer – im Vollbildmodus ohne Adresszeile und dank Service Worker komplett offline nutzbar.

---

## Datensicherung beim Handywechsel
Da alle Aufgaben zu 100 % privat und lokal auf deinem Handy gespeichert werden, kannst du jederzeit unter **Einstellungen → Backup exportieren** eine JSON-Datei sichern und auf einem neuen Gerät mit **Backup importieren** wiederherstellen.
