"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { PRIVACY_URL } from "@/lib/site";

// Only send known section names. Free text, report IDs and query strings stay out.
const sections = new Set(["/", "/berichte", "/publikationen", "/suche", "/analyse", "/news"]);
const subscribe = () => () => {};

export default function Analytics() {
  const path = usePathname();
  const [consent, setConsent] = useState(false);
  const canOptIn = useSyncExternalStore(subscribe, () => navigator.doNotTrack !== "1", () => false);

  useEffect(() => {
    if (!canOptIn || !consent || !sections.has(path)) return;
    const body = new URLSearchParams({
      idsite: "3",
      rec: "1",
      url: "https://verfassungsschutzberichte.de" + path,
    });
    void fetch("https://matomo.daten.cool/matomo.php", {
      method: "POST",
      mode: "no-cors",
      credentials: "omit",
      referrerPolicy: "no-referrer",
      body,
    }).catch(() => { /* Statistics are optional. */ });
  }, [canOptIn, consent, path]);

  if (!canOptIn || path !== PRIVACY_URL) return null;
  return (
    <section aria-labelledby="analytics-title" className="max-w-3xl mx-auto px-6 pb-20">
      <h2 className="font-headline text-2xl font-bold mb-3" id="analytics-title">Freiwillige Nutzungsstatistik</h2>
      <p>
        Mit Ihrer Einwilligung zählen wir über Matomo auf matomo.daten.cool in Prag,
        wie oft die Startseite und die fünf Hauptbereiche aufgerufen werden
        (Art. 6 Abs. 1 Buchst. a DSGVO). Wir senden nur die Adresse des Bereichs,
        ohne Suchbegriffe, Dokumentnamen, Verweisadresse oder Cookies. Bei der Verbindung
        erhält der Server Ihre IP-Adresse und Browserangaben. Matomo speichert
        die IP-Adresse gekürzt. Für die Besuchsdaten ist keine automatische Löschung eingerichtet.
      </p>
      <p className="mt-3">
        Ihre Wahl gilt bis zum Neuladen oder Schließen der Seite. Sie können Ihre
        Einwilligung hier jederzeit für die Zukunft widerrufen. „Do Not Track“ hat Vorrang.
      </p>
      <button type="button" className="mt-4 rounded-lg bg-blue-700 hover:bg-blue-800 text-white px-4 py-3"
        onClick={() => setConsent(!consent)}>
        {consent ? "Einwilligung widerrufen" : "Statistik für diesen Besuch erlauben"}
      </button>
    </section>
  );
}
