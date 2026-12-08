import Link from "next/link";
import Image from "next/image";
import SearchForm from "@/components/SearchForm";
import HomepageChart from "@/components/HomepageChart";
import CoverageMatrix from "@/components/CoverageMatrix";
import { reportInfo } from "@/lib/report-info";
import LegacyHashRedirect from "@/components/LegacyHashRedirect";
import { getIndex, getMainReportPageCount, getCoverImages } from "@/lib/queries/documents";
import { MAIN_DOCUMENT_TYPE } from "@/lib/variants";

const numberFormat = new Intl.NumberFormat("de-DE");

/** Title pages in the opener: two rows more than fill the widest grid. */
const COVER_COUNT = 60;

const examples = [
  { q: "NSU", label: "NSU" },
  { q: "Reichsbürger", label: "Reichsbürger" },
  { q: "Querdenk", label: "Querdenk" },
  { q: '"Letzte Generation"', label: "\u201eLetzte Generation\u201c" },
];

const charts = [
  { title: "Rechts- und Linksextremismus", queries: ["rechtsextrem", "linksextrem"] },
  { title: "RAF und NSU", queries: ["raf", "nsu"] },
  { title: "Islamismus und Salafismus", queries: ["islamismus", "salafismus"] },
  { title: "Internet und Cyber", queries: ["internet", "cyber"] },
];

const routes = [
  {
    href: "/suche",
    title: "Suchen",
    text: "Volltext über alle Seiten, mit Trefferstellen auf dem Original. Ein Begriff findet auch Zusammensetzungen; Phrasen stehen in Anführungszeichen, Alternativen werden mit OR verbunden.",
    cta: "Zur Suche",
  },
  {
    href: "/analyse",
    title: "Vergleichen",
    text: "Wie oft ein Begriff in welchem Jahr und in welchem Land vorkommt, bezogen auf die Textmenge, als Verlauf und als Karte.",
    cta: "Zur Analyse",
  },
  {
    href: "/berichte",
    title: "Blättern",
    text: "Jeder Bericht als Seitenansicht, PDF und Text, sortiert nach Behörde und Jahr, mit Kurzfassungen und Übersetzungen.",
    cta: "Zu den Berichten",
  },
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
  "font-medium text-blue-700 dark:text-blue-400 underline-offset-4 hover:underline";

function SectionHeading({ kicker, title, id }: { kicker: string; title: string; id: string }) {
  return (
    <div className="mb-6 lg:mb-10">
      <p className="text-sm font-medium uppercase tracking-widest text-blue-700 dark:text-blue-400 mb-3">
        {kicker}
      </p>
      <h2 id={id} className="font-headline font-bold text-3xl lg:text-4xl tracking-tight">
        {title}
      </h2>
    </div>
  );
}

export default async function HomePage() {
  const [{ index, total }, pageCount, covers] = await Promise.all([
    getIndex(MAIN_DOCUMENT_TYPE),
    getMainReportPageCount(),
    getCoverImages(COVER_COUNT),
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

  const stats = [
    { value: numberFormat.format(total), label: "Jahresberichte" },
    { value: numberFormat.format(pageCount), label: "Seiten im Volltext" },
    { value: String(held.length), label: "Behörden" },
    ...(hasReports ? [{ value: `${firstHeldYear}–${latestYear}`, label: "Berichtsjahre" }] : []),
  ];

  return (
    <>
      <LegacyHashRedirect />

      <section className="relative isolate overflow-hidden bg-gray-950 text-white">
        <div aria-hidden="true" className="absolute inset-0 -z-10">
          <div className="absolute -inset-x-40 -top-24 -bottom-24 grid grid-cols-6 sm:grid-cols-8 lg:grid-cols-12 gap-3 -rotate-6 origin-center opacity-60 grayscale">
            {covers.map((c) => (
              <Image
                key={c.file_url}
                src={c.file_url}
                alt=""
                width={160}
                height={226}
                sizes="(min-width: 1024px) 10vw, (min-width: 640px) 14vw, 18vw"
                className="aspect-[1/1.414] w-full rounded-sm object-cover object-top shadow-lg"
              />
            ))}
          </div>
          <div className="absolute inset-0 bg-gray-950/80 lg:bg-transparent lg:bg-gradient-to-r lg:from-gray-950/85 lg:via-gray-950/60 lg:to-gray-950/5" />
          <div className="absolute inset-x-0 bottom-0 h-64 bg-gradient-to-t from-gray-950 via-gray-950/80 to-transparent" />
        </div>

        <div className="max-w-6xl mx-auto px-6 pt-20 pb-12 lg:pt-32 lg:pb-16">
          <div className="max-w-3xl">
            <p className="text-sm font-medium uppercase tracking-widest text-blue-300 mb-6">
              Archiv der Verfassungsschutzberichte
            </p>
            <h1 className="font-headline font-bold text-5xl sm:text-6xl lg:text-7xl leading-[0.98] tracking-tight mb-8 text-balance">
              Was der Verfassungs&shy;schutz aufschreibt.
              {hasReports && (
                <span className="block text-gray-400"> Seit {firstHeldYear}.</span>
              )}
            </h1>
            <p className="text-lg lg:text-xl text-gray-300 leading-relaxed max-w-2xl mb-10">
              Die Jahresberichte von Bundesamt und Landes&auml;mtern im
              Volltext: durchsuchbar, vergleichbar, frei herunterladbar.
            </p>
            <div className="max-w-2xl">
              <SearchForm size="lg" />
              <p className="mt-4 text-sm text-gray-300">
                <span className="mr-2">Zum Beispiel:</span>
                {examples.map((ex, i) => (
                  <span key={ex.q}>
                    <Link
                      href={`/suche?q=${encodeURIComponent(ex.q)}`}
                      className="text-white underline decoration-gray-500 underline-offset-4 hover:decoration-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-300"
                    >
                      {ex.label}
                    </Link>
                    {i < examples.length - 1 && <span aria-hidden="true">, </span>}
                  </span>
                ))}
              </p>
            </div>
          </div>

          <dl className="mt-16 lg:mt-24 grid grid-cols-2 lg:grid-cols-4 gap-y-8 border-t border-white/15 pt-8">
            {stats.map((s) => (
              <div key={s.label}>
                <dt className="text-sm text-gray-400">{s.label}</dt>
                <dd className="mt-1 font-headline font-bold text-3xl lg:text-4xl tracking-tight tabular-nums whitespace-nowrap">
                  {s.value}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section aria-labelledby="archiv" className="py-20 lg:py-24">
        <div className="max-w-6xl mx-auto px-6">
          <div className="grid lg:grid-cols-3 gap-10 lg:gap-16">
            <div>
              <SectionHeading kicker="Bestand" title="Das Archiv auf einen Blick" id="archiv" />
              <p className="text-gray-700 dark:text-gray-300 leading-relaxed mb-4">
                Jede Zeile ist eine Beh&ouml;rde, jedes K&auml;stchen ein
                Berichtsjahr. &Auml;ltere Berichte nehmen die &Auml;mter meist
                von ihren Webseiten; viele L&uuml;cken lassen sich nur mit
                Exemplaren aus Bibliotheken schlie&szlig;en. Wer einen
                fehlenden Bericht hat, kann ihn &uuml;ber den{" "}
                <Link href="/seite/kontakt" className={linkClass}>
                  Kontakt
                </Link>{" "}
                schicken.
              </p>
              {hasReports && (
                <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
                  <span className="font-medium text-gray-900 dark:text-gray-100">
                    Neu im Archiv:
                  </span>{" "}
                  Berichtsjahr {latestYear},{" "}
                  {missing.length === 0
                    ? `vollständig für alle ${expected.length} Behörden.`
                    : `${expected.length - missing.length} von ${expected.length} Behörden; es fehlen noch ${missing.join(", ")}.`}
                </p>
              )}
            </div>
            <div className="lg:col-span-2 lg:pt-2">
              {hasReports && <CoverageMatrix index={index} minYear={minYear} maxYear={latestYear} />}
              <p className="mt-6 text-sm">
                <Link href="/berichte" className={linkClass}>
                  Alle Berichte nach Beh&ouml;rde und Jahr
                </Link>
              </p>
            </div>
          </div>
        </div>
      </section>

      <section aria-labelledby="verlaeufe" className="bg-gray-50 dark:bg-gray-900 border-y border-gray-200 dark:border-gray-800 py-20 lg:py-24">
        <div className="max-w-6xl mx-auto px-6">
          <div className="grid lg:grid-cols-3 gap-6 lg:gap-16 items-end mb-10">
            <div className="lg:col-span-2">
              <SectionHeading kicker="Verläufe" title="Was der Verfassungsschutz wann besonders beachtet" id="verlaeufe" />
            </div>
            <p className="text-gray-700 dark:text-gray-300 leading-relaxed lg:mb-10">
              Erw&auml;hnungen je 100.000 W&ouml;rter in allen
              Jahresberichten. Die H&auml;ufigkeit zeigt, wor&uuml;ber die
              Beh&ouml;rden schreiben, nicht, wie sich die Lage entwickelt.
            </p>
          </div>
          <div className="grid md:grid-cols-2 gap-6">
            {charts.map((c) => (
              <div
                key={c.title}
                className="bg-white dark:bg-gray-950 border border-gray-200 dark:border-gray-800 rounded-lg p-6"
              >
                <HomepageChart
                  title={c.title}
                  subtitle="Erwähnungen je 100.000 Wörter"
                  queries={c.queries}
                />
                <Link
                  href={`/analyse?${new URLSearchParams(c.queries.map((q) => ["q", q]))}`}
                  className={`mt-4 inline-block text-sm ${linkClass}`}
                >
                  Werte als Tabelle<span className="sr-only">: {c.title}</span>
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

      <section aria-labelledby="zugaenge" className="py-20 lg:py-24">
        <div className="max-w-6xl mx-auto px-6">
          <SectionHeading kicker="Zugänge" title="Drei Wege in die Berichte" id="zugaenge" />
          <ol className="grid md:grid-cols-3 gap-10">
            {routes.map((r, i) => (
              <li key={r.href} className="border-t-2 border-gray-900 dark:border-gray-100 pt-6">
                <span aria-hidden="true" className="block font-headline font-bold text-sm tabular-nums text-gray-500 dark:text-gray-400 mb-3">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <h3 className="font-headline font-bold text-xl mb-3">{r.title}</h3>
                <p className="text-gray-700 dark:text-gray-300 leading-relaxed mb-4">{r.text}</p>
                <Link href={r.href} className={linkClass}>
                  {r.cta}
                </Link>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section aria-labelledby="kritisch" className="bg-gray-900 dark:bg-black text-white py-20 lg:py-24">
        <div className="max-w-6xl mx-auto px-6 grid lg:grid-cols-5 gap-12 lg:gap-16">
          <div className="lg:col-span-2">
            <p className="text-sm font-medium uppercase tracking-widest text-blue-300 mb-3">
              Einordnung
            </p>
            <h2 id="kritisch" className="font-headline font-bold text-3xl lg:text-4xl tracking-tight mb-6">
              Quelle, nicht Wahrheit
            </h2>
            <p className="text-gray-300 leading-relaxed mb-6">
              Der Verfassungsschutz ist ein Inlandsgeheimdienst und keine
              neutrale Instanz. Seine Berichte zeigen, wen er beobachtet und
              wie er dar&uuml;ber spricht. Wer sie liest, sollte sie
              pr&uuml;fen, nicht &uuml;bernehmen. Dieses Archiv macht das
              m&ouml;glich.
            </p>
            <Link href="/seite/ueber-uns" className="font-medium text-blue-300 underline-offset-4 hover:underline">
              &Uuml;ber das Projekt und Stimmen dazu
            </Link>
          </div>
          <figure className="lg:col-span-3 lg:border-l lg:border-gray-700 lg:pl-16">
            <blockquote className="font-serif text-2xl lg:text-3xl leading-snug text-gray-100">
              &bdquo;Ihre Berichte sind das kleine bisschen Transparenz, das
              der &Ouml;ffentlichkeit zugestanden wird. Jetzt wird es
              erstmalig m&ouml;glich, sie gezielt l&auml;ngsschnittlich zu
              analysieren.&ldquo;
            </blockquote>
            <figcaption className="mt-8 flex items-center gap-4">
              <Image src="/avatars/ln.jpg" alt="" width={48} height={48} className="w-12 h-12 rounded-full" />
              <span>
                <span className="block font-bold">Linus Neumann</span>
                <span className="block text-sm text-gray-400">
                  Hacker und Sprecher des Chaos Computer Club
                </span>
              </span>
            </figcaption>
          </figure>
        </div>
      </section>

      <section aria-labelledby="offene-daten" className="py-20 lg:py-24">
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
          <form method="post" action="https://listen.daten.cool/subscription/form" className="flex flex-col sm:flex-row gap-3">
            <input type="hidden" name="nonce" />
            <input type="hidden" name="l" value="4539a1e9-ea50-4a91-bd6e-6730ea3eedd0" />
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
              className="flex-1 px-4 py-3 border border-gray-300 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-950 text-gray-900 dark:text-gray-100 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
            <button
              type="submit"
              className="px-6 py-3 bg-blue-700 text-white rounded-lg font-medium hover:bg-blue-800 transition-colors whitespace-nowrap"
            >
              Abonnieren
            </button>
          </form>
        </div>
      </section>
    </>
  );
}
