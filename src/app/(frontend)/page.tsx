import Link from "next/link";
import Image from "next/image";
import { ArrowRight, ChevronDown } from "lucide-react";
import SearchForm from "@/components/SearchForm";
import HomepageChart from "@/components/HomepageChart";
import CoverageMatrix from "@/components/CoverageMatrix";
import { latestReportYear, reportInfo } from "@/lib/report-info";
import LegacyHashRedirect from "@/components/LegacyHashRedirect";
import { getIndex, getMainReportPageCount, getCoverImages } from "@/lib/queries/documents";
import Testimonials from "@/components/Testimonials";
import ReportCovers from "@/components/ReportCovers";
import { MAIN_DOCUMENT_TYPE } from "@/lib/variants";
import { PRIVACY_URL } from "@/lib/site";

const numberFormat = new Intl.NumberFormat("de-DE");

const COVER_COUNT = 24;

const examples = [
  { q: "NSU", label: "NSU" },
  { q: "Reichsbürger", label: "Reichsbürger" },
  { q: '"Letzte Generation"', label: "\u201eLetzte Generation\u201c" },
];

const charts = [
  { title: "Facebook oder Telegram?", queries: ["Facebook", "Telegram"], minYear: 2015, compare: [2020, 2021] },
  { title: "Wie oft geht es um Sabotage und Desinformation?", queries: ["Sabotage", "Desinformation"], minYear: 2015, compare: [2020, 2025] },
  { title: "Wann häufen sich die Nennungen von Reichsbürgern?", queries: ["Reichsbürger", "Selbstverwalter"], minYear: 2010, compare: [2015, 2016] },
  { title: "Rechts- und Linksextremismus im Zeitvergleich", queries: ["rechtsextrem", "linksextrem"], minYear: 1993, compare: [2015, 2025] },
];

const downloads = [
  { href: "/downloads/vsberichte.zip", title: "Alle PDFs", detail: "ZIP-Archiv, über 6 GB" },
  { href: "/downloads/vsberichte-texts.zip", title: "Alle Texte", detail: "ZIP-Archiv, eine Textdatei je Bericht" },
  { href: "/api", title: "JSON-API", detail: "Verzeichnis und Einzelberichte" },
  {
    href: "https://github.com/codeforberlin/verfassungsschutzberichte.de",
    title: "Quellcode",
    detail: "Open Source auf GitHub",
  },
];

const partners = [
  { href: "https://www.apabiz.de", src: "/logos/apabiz.svg", alt: "apabiz e.V.", invert: true },
  { href: "https://www.humanistische-union.de/", src: "/logos/hu.jpg", alt: "Humanistische Union", invert: false },
  { href: "https://blackbox-vs.de", src: "/logos/blackbox.jpg", alt: "Blackbox VS", invert: false },
  { href: "https://fragdenstaat.de", src: "/logos/frag_den_staat_logo.svg", alt: "FragDenStaat", invert: true },
  { href: "https://codefor.de", src: "/logos/CFG_logo.svg", alt: "Code for Germany", invert: true },
  { href: "https://okfn.de", src: "/logos/okf.svg", alt: "Open Knowledge Foundation Deutschland", invert: true },
];

const linkClass =
  "font-medium text-blue-700 dark:text-blue-400 underline underline-offset-4 decoration-blue-700/40 dark:decoration-blue-400/50 hover:decoration-current";

function SectionHeading({ kicker, title, id }: { kicker: string; title: string; id: string }) {
  return (
    <div className="mb-5">
      <p className="text-xs font-bold uppercase tracking-[0.16em] text-blue-700 dark:text-blue-400 mb-3">
        {kicker}
      </p>
      <h2 id={id} className="font-headline font-bold text-3xl lg:text-4xl tracking-tight text-balance">
        {title}
      </h2>
    </div>
  );
}

export default async function HomePage() {
  const lastYear = latestReportYear();
  const [{ index, total }, pageCount, covers] = await Promise.all([
    getIndex(MAIN_DOCUMENT_TYPE, lastYear),
    getMainReportPageCount(lastYear),
    getCoverImages(COVER_COUNT, lastYear),
  ]);

  const held = index.filter((j) => j.years.length > 0);
  const allYears = held.flatMap((j) => j.years);
  const hasReports = allYears.length > 0;
  const startYears = index.flatMap((j) => reportInfo.startYear[j.jurisdiction] ?? []);
  const firstHeldYear = hasReports ? Math.min(...allYears) : 0;
  // The matrix also shows the years before the first held report.
  const minYear = hasReports ? Math.min(firstHeldYear, ...startYears) : 0;
  const latestYear = hasReports ? Math.max(...allYears) : 0;
  // Authorities expected to publish for the latest year: started by then and not a known gap year.
  const expected = index.filter(
    (j) =>
      (reportInfo.startYear[j.jurisdiction] ?? minYear) <= latestYear &&
      !(reportInfo.noReports[j.jurisdiction] ?? []).includes(latestYear),
  );
  const missing = expected.filter((j) => !j.years.includes(latestYear)).map((j) => j.jurisdiction);

  const latestFederalYear = index.find((j) => j.jurisdiction === "Bund")?.years[0];
  const stats = [
    { value: numberFormat.format(total), label: "Jahresberichte" },
    { value: numberFormat.format(pageCount), label: "Seiten im Volltext" },
    { value: String(held.length), label: "Behörden" },
    ...(hasReports ? [{ value: `${firstHeldYear}–${latestYear}`, label: "Berichtsjahre" }] : []),
  ];

  return (
    <>
      <LegacyHashRedirect />

      <section className="bg-gray-950 text-white">
        <div className="max-w-6xl mx-auto px-5 sm:px-6 pt-12 sm:pt-16 lg:pt-20">
          <div className="grid items-center gap-10 lg:grid-cols-[1.32fr_1fr] lg:gap-12">
            <div className="min-w-0">
              <p className="mb-5 text-xs sm:text-sm font-semibold uppercase tracking-[0.15em] text-gray-300">
                Zivilgesellschaftliches Archiv
              </p>
              <h1 className="font-headline font-bold text-[clamp(1.75rem,8.75vw,4rem)] lg:text-[min(5.3vw,3.875rem)] leading-[1.08] tracking-tight">
                Wen <mark className="bg-yellow-400 text-gray-950 px-1">erwähnt</mark> der{" "}
                <span className="block">Verfassungs<wbr />schutz?</span>
              </h1>
              <p className="mt-5 max-w-xl text-base sm:text-lg text-gray-200 leading-relaxed">
                Durchsuche die Jahresberichte von Bund und Ländern.{" "}
                <span className="sm:block">Lies jede Fundstelle im Original.</span>
              </p>
              <div className="mt-7 max-w-xl">
                <SearchForm />
                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                  <span className="text-gray-300">Beispiele</span>
                  {examples.map((ex) => (
                    <Link
                      key={ex.q}
                      href={`/suche?q=${encodeURIComponent(ex.q)}`}
                      className="py-1 underline decoration-gray-400 underline-offset-4 hover:text-yellow-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-yellow-300"
                    >
                      {ex.label}
                    </Link>
                  ))}
                </div>
              </div>
            </div>
            {covers.length > 0 && (
              <ReportCovers key={covers.map(c => c.file_url).join("|")} covers={covers} />
            )}
          </div>

          <dl className="mt-10 lg:mt-16 grid grid-cols-2 sm:grid-cols-4 gap-y-5 border-t border-white/25 py-6 lg:py-8">
            {stats.map((s) => (
              <div key={s.label} className="flex flex-col-reverse gap-1">
                <dt className="text-sm text-gray-300">{s.label}</dt>
                <dd className="font-headline font-bold text-2xl md:text-3xl lg:text-4xl tracking-tight tabular-nums">
                  {s.value}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section aria-labelledby="archiv" className="py-12 lg:py-20">
        <div className="max-w-6xl mx-auto px-5 sm:px-6 grid lg:grid-cols-3 gap-10 lg:gap-16">
          <div>
            <SectionHeading kicker="Bestand" title="Berichte nach Behörde und Jahr" id="archiv" />
            <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
              Jedes Kästchen steht für ein Berichtsjahr. Wähle eine Zeile,
              um die Berichte der Behörde zu öffnen.
            </p>
            {hasReports && (
              <div className="my-6 border-y border-gray-200 dark:border-gray-800 py-5">
                <Link
                  href={`/berichte?min_year=${latestYear}&max_year=${latestYear}`}
                  className={`inline-flex items-center gap-2 ${linkClass}`}
                >
                  Jahrgang {latestYear} öffnen <ArrowRight size={18} aria-hidden="true" />
                </Link>
                <p className="mt-2 text-sm text-gray-700 dark:text-gray-300">
                  {expected.length - missing.length} von {expected.length} Behörden im Archiv
                </p>
                {missing.length > 0 && (
                  <details className="group mt-2 text-sm">
                    <summary className="flex items-center gap-1 cursor-pointer font-medium">
                      Welche fehlen?
                      <ChevronDown size={16} aria-hidden="true" className="group-open:rotate-180" />
                    </summary>
                    <p className="mt-2 text-gray-700 dark:text-gray-300">{missing.join(", ")}</p>
                  </details>
                )}
              </div>
            )}
            <div className="flex flex-col items-start gap-3 mt-5">
              {latestFederalYear && (
                <Link href={`/bund/${latestFederalYear}`} className={linkClass}>
                  Bundesbericht {latestFederalYear} lesen
                </Link>
              )}
              <Link href="/berichte" className={linkClass}>Alle Berichte ansehen</Link>
            </div>
          </div>
          <div className="min-w-0 lg:col-span-2">
            {hasReports && <CoverageMatrix index={index} minYear={minYear} maxYear={latestYear} />}
            <p className="mt-6 text-sm text-gray-600 dark:text-gray-400">
              Viele ältere Berichte verschwinden von den Webseiten der Behörden.{" "}
              <Link href="/seite/kontakt" className={linkClass}>Fehlenden Bericht melden</Link>
            </p>
          </div>
        </div>
      </section>

      <section aria-labelledby="verlaeufe" className="bg-gray-50 dark:bg-gray-900 border-y border-gray-200 dark:border-gray-800 py-12 lg:py-20">
        <div className="max-w-6xl mx-auto px-6">
          <SectionHeading kicker="Analyse" title="Welche Begriffe tauchen wann auf?" id="verlaeufe" />
          <p className="max-w-2xl text-gray-700 dark:text-gray-300 leading-relaxed mb-8">
            Wir zählen die Nennungen auf den gefundenen Seiten der Jahresberichte,
            auch in zusammengesetzten Wörtern. Die Kurven zeigen, worüber die Behörden
            schreiben. Wie häufig etwas passiert, lässt sich daraus allein nicht ablesen.
          </p>
          <div className="grid md:grid-cols-2 gap-6">
            {charts.map((c) => (
              <div
                key={c.title}
                className="bg-white dark:bg-gray-950 border border-gray-200 dark:border-gray-800 rounded-lg p-4 sm:p-6 min-w-0"
              >
                <HomepageChart
                  title={c.title}
                  compare={c.compare}
                  minYear={c.minYear}
                  maxYear={lastYear}
                  queries={c.queries}
                />
                <Link
                  href={`/analyse?${new URLSearchParams([...c.queries.map((q) => ["q", q]), ["min_year", String(c.minYear)], ["max_year", String(lastYear)]])}`}
                  className={`mt-4 inline-block text-sm ${linkClass}`}
                >
                  Tabelle und Ländervergleich<span className="sr-only">: {c.title}</span>
                </Link>
              </div>
            ))}
          </div>
          <p className="mt-8">
            <Link href="/analyse" className={linkClass}>
              Eigene Begriffe vergleichen
            </Link>
          </p>
        </div>
      </section>

      <section aria-labelledby="kritisch" className="bg-gray-900 dark:bg-black text-white py-12 lg:py-20">
        <div className="max-w-6xl mx-auto px-6">
          <div className="grid lg:grid-cols-5 gap-6 lg:gap-16">
            <div className="lg:col-span-2">
              <p className="text-sm font-medium uppercase tracking-widest text-blue-300 mb-3">
                Einordnung
              </p>
              <h2 id="kritisch" className="font-headline font-bold text-3xl lg:text-4xl tracking-tight">
                Berichte kritisch lesen
              </h2>
            </div>
            <div className="lg:col-span-3 text-gray-300 leading-relaxed">
              <p>
                Die Berichte geben die Sicht des Verfassungsschutzes wieder.
                Eine Erwähnung allein sagt wenig aus. In welchem Zusammenhang
                steht der Name? Hat die Behörde die Passage später geändert?
              </p>
              <p className="mt-4">
                Für manche Berichte haben wir mehrere Fassungen archiviert.{" "}
                <Link href="/suche?fruehere=1" className="text-blue-300 underline underline-offset-4">
                  Frühere Fassungen in die Suche einbeziehen
                </Link>
              </p>
            </div>
          </div>
          <Testimonials />
        </div>
      </section>

      <section aria-labelledby="offene-daten" className="py-12 lg:py-20">
        <div className="max-w-6xl mx-auto px-6 grid lg:grid-cols-3 gap-10 lg:gap-16">
          <div>
            <SectionHeading kicker="Offene Daten" title="Alles zum Herunterladen" id="offene-daten" />
            <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
              Berichte, Texte und Schnittstelle sind frei nutzbar, f&uuml;r
              Recherche, Forschung und eigene Auswertungen.
            </p>
          </div>
          <ul className="lg:col-span-2 divide-y divide-gray-200 dark:divide-gray-800 border-y border-gray-200 dark:border-gray-800">
            {downloads.map((d) => (
              <li key={d.href}>
                <a
                  href={d.href}
                  className="group flex items-baseline justify-between gap-6 py-5"
                >
                  <span className="font-headline font-bold text-lg group-hover:text-blue-700 dark:group-hover:text-blue-400 transition-colors">
                    {d.title}
                  </span>
                  <span className="text-sm text-gray-600 dark:text-gray-400 text-right">
                    {d.detail}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section aria-labelledby="unterstuetzer" className="border-t border-gray-200 dark:border-gray-800 py-16">
        <div className="max-w-6xl mx-auto px-6">
          <h2 id="unterstuetzer" className="text-sm font-medium uppercase tracking-widest text-gray-600 dark:text-gray-400 mb-10 text-center">
            Unterst&uuml;tzt von
          </h2>
          <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-10 items-center justify-items-center">
            {partners.map((p) => (
              <li key={p.href}>
                <a href={p.href} target="_blank" rel="noopener noreferrer" className="block grayscale hover:grayscale-0 transition">
                  <Image
                    src={p.src}
                    alt={p.alt}
                    width={120}
                    height={48}
                    className={`h-10 w-auto ${p.invert ? "dark:invert" : ""}`}
                    unoptimized={p.src.endsWith(".svg")}
                  />
                </a>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section id="newsletter" aria-labelledby="newsletter-title" className="bg-gray-50 dark:bg-gray-900 border-t border-gray-200 dark:border-gray-800 py-16 scroll-mt-20">
        <div className="max-w-6xl mx-auto px-6 grid lg:grid-cols-2 gap-8 items-center">
          <div>
            <h2 id="newsletter-title" className="font-headline font-bold text-2xl mb-2">
              Neue Berichte per E-Mail
            </h2>
            <p className="text-gray-700 dark:text-gray-300">
              Eine Nachricht, wenn neue Berichte oder Auswertungen erscheinen.
              Fragen und Hinweise gerne &uuml;ber den{" "}
              <Link href="/seite/kontakt" className={linkClass}>
                Kontakt
              </Link>
              .
            </p>
          </div>
          <form method="post" action="https://listen.daten.cool/subscription/form" className="grid gap-3" aria-describedby="newsletter-privacy">
            <input type="hidden" name="nonce" />
            <input type="hidden" name="l" value="4539a1e9-ea50-4a91-bd6e-6730ea3eedd0" />
            <div className="flex flex-col sm:flex-row gap-3">
              <label htmlFor="email-input" className="sr-only">
                E-Mail-Adresse
              </label>
              <input
                id="email-input"
                type="email"
                name="email"
                autoComplete="email"
                placeholder="name@beispiel.de"
                required
                className="min-w-0 flex-1 px-4 py-3 border border-gray-300 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-950 text-gray-900 dark:text-gray-100 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
              <button
                type="submit"
                className="px-6 py-3 bg-blue-700 text-white rounded-lg font-medium hover:bg-blue-800 transition-colors whitespace-nowrap"
              >
                Abonnieren
              </button>
            </div>
            <p id="newsletter-privacy" className="text-sm text-gray-700 dark:text-gray-300">
              Erst nach Bestätigung per E-Mail erhalten Sie den Newsletter. Jederzeit abbestellbar.{" "}
              <Link href={PRIVACY_URL} className={linkClass}>Datenschutz beim Newsletter</Link>
            </p>
          </form>
        </div>
      </section>
    </>
  );
}
