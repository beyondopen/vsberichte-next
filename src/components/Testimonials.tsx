import Image from 'next/image'
import Link from 'next/link'

// Verbatim excerpts from the longer statements in content/pages/ueber-uns.md.
const voices = [
  {
    name: 'Katharina Nocun',
    role: 'Bürgerrechtlerin und Netzaktivistin',
    portrait: 'kn.jpg',
    excerpt: 'Diese Plattform leistet einen wichtigen Beitrag für die kritische Auseinandersetzung mit der Arbeit des Verfassungsschutzes.',
  },
  {
    name: 'Linus Neumann',
    role: 'Hacker und ein Sprecher des Chaos Computer Club',
    portrait: 'ln.jpg',
    excerpt: 'Ihre Berichte sind das kleine bisschen Transparenz, das der Öffentlichkeit zugestanden wird. Jetzt wird es erstmalig möglich, sie gezielt längsschnittlich zu analysieren.',
  },
  {
    name: 'Arne Semsrott',
    role: 'Aktivist und Projektleiter bei FragDenStaat',
    portrait: 'as.jpg',
    excerpt: 'Die Aktenvernichtung und die Verharmlosung der rechten Gewalt sind einer Demokratie unwürdig. Die Zivilgesellschaft muss weiter Druck aufbauen, um deutsche Geheimdienste besser zu kontrollieren.',
  },
  {
    name: 'Michèle Winkler',
    role: 'Referentin beim Komitee für Grundrechte und Demokratie',
    portrait: 'mw.jpg',
    excerpt: 'Aus radikal demokratischer Sicht dürfte es grundsätzlich keine Inlandsgeheimdienste geben. Auf dem Weg dahin muss diesen Behörden und ihrer an Eigeninteressen ausgerichteten und politisch motivierten Außendarstellung kritisch begegnet werden. Dies wird durch diese Webseite nun einfacher.',
  },
]

export default function Testimonials() {
  return (
    <section id="stimmen" aria-labelledby="stimmen-title" className="mt-12 scroll-mt-24">
      <h2 id="stimmen-title" className="font-headline font-bold text-3xl lg:text-4xl tracking-tight">
        Stimmen zum Archiv
      </h2>
      <div className="mt-8 grid md:grid-cols-2 gap-x-14 gap-y-10">
        {voices.map(({ name, role, portrait, excerpt }) => (
          <figure key={name} className="flex flex-col justify-between gap-5 border-t border-gray-600 pt-6">
            <blockquote className="font-serif text-xl lg:text-2xl leading-snug text-gray-100">
              „{excerpt}“
            </blockquote>
            <figcaption className="flex items-center gap-4">
              <Image src={`/avatars/${portrait}`} alt="" width={56} height={56} className="size-14 rounded-full object-cover" />
              <span>
                <span className="block font-bold">{name}</span>
                <span className="block text-sm text-gray-300">{role}</span>
              </span>
            </figcaption>
          </figure>
        ))}
      </div>
      <div className="mt-10 flex flex-wrap items-baseline justify-between gap-4">
        <Link href="/seite/ueber-uns" className="font-medium text-blue-300 underline underline-offset-4">
          Alle vier Stimmen in voller Länge
        </Link>
        <p className="text-xs text-gray-300">
          Porträt Katharina Nocun ·{' '}
          <a className="underline underline-offset-2" href="https://www.gordonwelters.com/">Gordon Welters</a>
          {' · '}
          <a className="underline underline-offset-2" href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>
        </p>
      </div>
    </section>
  )
}
