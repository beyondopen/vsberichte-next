---
title: Fragen und Antworten
slug: faq
---
## Woher kommen die Dokumente?

Die Verfassungsschutzberichte werden von den Ämtern auf ihrer Webseite veröffentlicht. Leider werden ältere Berichte meistens depubliziert, jedoch schwirren viele Kopien noch im Netz. Alle Verfassungsschutzberichte sind in Bibliotheken vorhanden und können theoretisch eingescannt werden. Falls dir ein fehlender Bericht vorliegt, [kontaktiere](/seite/kontakt) uns bitte.

## Warum nimmt der Verfassungsschutz die alten Berichte aus dem Netz?

Einige Behörden, wie z. B. der [Verfassungsschutz Brandenburg](https://verfassungsschutz.brandenburg.de/cms/detail.php/lbm1.c.337054.de), lassen ihre Berichte online. Die meisten anderen Ämter nehmen die Berichte nach ein paar Jahren offline. Das Bundesamt für Verfassungsschutz behauptet, dass sie aus [Datenschutzgründen nur Berichte der letzten fünf Jahren vorhalten](/static/bfvs_datenschutz.jpg). Online sind dennoch alle seine Berichte bis 1999 zu finden. Auf über 300 Berichte sind wir nur per Recherche via [archive.org](https://archive.org/web/) gestoßen ([z. B. Berichte aus Bayern](https://web.archive.org/web/20090307123734/http://www.verfassungsschutz.bayern.de/service/berichte/)).

## Können jetzt Personen und Organisation, die in Berichten erwähnt werden, über die z. B. die Google-Suche gefunden werden?

Nein, Suchmaschinen ist es auf dieser Webseite [untersagt](https://de.wikipedia.org/wiki/Robots_Exclusion_Standard) den Text aus den Berichten in ihre Suchergebnisse aufzunehmen. Die Berichte sind keine verlässliche Informationsquelle und daher sollten die Erwähnungen nicht aus dem Kontext gerissen werden.

## Wie wurden die Dokumente bearbeitet?

Die neueren Berichte liegen als textbasiertes PDF vor. Das bedeutet, dass es einfach ist den Text zu extrahieren. Ältere und auch eingescannte Berichte bestehen nur als Bilder. Um darin suchen zu können muss erst eine [Texterkennung](https://de.wikipedia.org/wiki/Texterkennung) durchgeführt werden. Dafür wurden [OCRmyPDF](https://ocrmypdf.readthedocs.io/en/latest/) benutzt, das wiederum [Tesseract 4.0](https://github.com/tesseract-ocr/tesseract) verwendet. Die Datenqualität ist mal besser und mal schlechter, da es abhängig von vielen Faktoren wie z. B. der Schriftart ist. Einige Dokumente mussten umfangreich manuell bereinigt werden, da z. B. die Reihenfolge der Seiten durch das Scannen fehlerhaft war.

## Welche Suchoperationen werden unterstützt?

Generell operiert die Suche auf einzelnen PDF-Seiten. Wenn mehrere Wörter in der Abfrage verwendet werden, gibt es mehrere Möglichkeiten komplexere Anfragen zu stellen. Standardmäßig müssen beide Suchbegriffe irgendwo auf der Seite vorkommen. Bei der Suche [Kommunistische Partei](/suche?q=kommunistische%20partei) müssen *Kommunistische* und *Partei* auf der gleichen Seite vorkommen. Damit nur Treffern mit genau der Phrase gefunden werden, können Anführungszeichen gesetzt werden: [„Kommunistische Partei“](/suche?q=%22kommunistische%20partei%22). Mit *or* kann man sagen, dass nur einer von beiden Begriffen auftauchen soll, z. B. [links or rechts](/suche?q=links%20or%20rechts). Zudem lassen sich mit den Klammern ( und ) Suchanfragen kombinieren: [(links or rechts) kind](/suche?q=(links%20or%20rechts)%20kind). Aktuell sind alle Suchanfragen sog. Wildcard Queries. Das bedeutet, dass nur der Anfang eines Wortes zum Suchbegriff übereinstimmen muss, um als Treffer erkannt zu werden.

## Wie wird die relative Häufigkeit für die einzelnen Wörter errechnet?

Im ersten Schritt werden die absoluten Erwähnungen pro Jahr errechnet. Dazu wird eine Suche ausgeführt und dann pro gefundener Seite die Vorkommen summiert. Dabei werden nur exakte Treffer der Begriffe berücksichtigt. Die Suche findet teilweise auch Resultate, bei denen Wörter nur teilweise übereinstimmen. Diese werden bei den Trends nicht gezählt, um die Rate der [falsch Positiven](https://de.wikipedia.org/wiki/Beurteilung_eines_bin%C3%A4ren_Klassifikators#Wahrheitsmatrix:_Richtige_und_falsche_Klassifikationen) zu verringern.

Im zweiten Schritt werden die Häufigkeiten relativiert, da die absolute Anzahl an Wörtern pro Jahr schwankt (da z. B. noch nicht für alle Jahre Berichte vorhanden sind). Dazu werden die absoluten Werte durch die Anzahl aller Wörter in einem Jahr dividiert.

## Wie aussagekräftig sind die Verfassungsschutz-Trends?

Wie jede quantitative Auswertung ersetzt sie keine qualitative Analyse, um Schlussfolgerungen zu ziehen. So wird zum Beispiel [die AfD im Bundes-Bericht 2018](/suche?min_year=2018&max_year=2018&jurisdiction=bund&q=afd) nur als Opfer von Gewalt gelistet. Das Verfahren ist lediglich ein Einstiegspunkt für tiefergehendere Betrachtungen.

Zudem schwanken die Resultate je nach Begriff. So liefert eine Suche nach „AfD“ auch Treffer für die Organisation „AFDP“. Hier sind die Grenzen des Verfahrens erreicht, daher sollten man die Ergebnisse auf Plausibilität überprüfen. Theoretisch ist es möglich diese Verwechslung zu umgehen, indem man versucht [Eigennamen zu erkennen](https://en.wikipedia.org/wiki/Named-entity_recognition). Dazu ist die Texterkennung bei alten Dokumenten noch zu schlecht.

## Ist die Domain nicht zu lang? Habt ihr eine Onion-Service-Adresse?

Es gibt eine Weiterleitung von [vsberichte.de](https://vsberichte.de). 😉 Außerdem gibt es eine Onion-Service-Adresse, dazu ist aber der [Tor Browser](https://www.torproject.org/de/) notwendig: [zq5x...w6yd.onion](http://zq5xve7vxljrsccptc4wxmuebnuiglhylahfwahyw7dzlxc43em4w6yd.onion)

## Daten

Die [PDFs](/downloads/vsberichte.zip) (>6GB) und die [Text-Dateien](/downloads/vsberichte-texts.zip) der Berichte gibt es jeweils gebündelt als ZIP-File und es steht eine minimalistische JSON-API bereit ([Übersicht](/api), [Einzelansicht](/api/bund/2018)).
