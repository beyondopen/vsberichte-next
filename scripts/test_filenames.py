"""Run with: python -m unittest test_filenames (from scripts/)."""
import json
import tempfile
import unittest
from datetime import date
from pathlib import Path

from filenames import parse_filename, read_sidecar


class ParseFilename(unittest.TestCase):
    def test_existing_names(self):
        self.assertEqual(parse_filename("vsbericht-2023.pdf")["jurisdiction"], "Bund")
        bw = parse_filename("vsbericht-bw-2025.pdf")
        self.assertEqual((bw["jurisdiction"], bw["year"], bw["document_type"], bw["slug"]), ("Baden-Württemberg", 2025, "jahresbericht", ""))
        self.assertEqual(parse_filename("vsbericht-2013-kurzfassung.pdf")["document_type"], "kurzfassung")
        self.assertEqual(parse_filename("vsbericht-be-2008_en.pdf")["language"], "en")

    def test_publication_and_revision(self):
        pub = parse_filename("vsbericht-2023-broschuere-reichsbuerger-und-selbstverwalter.pdf")
        self.assertEqual((pub["document_type"], pub["slug"], pub["revision_date"]), ("broschuere", "reichsbuerger-und-selbstverwalter", None))
        rev = parse_filename("vsbericht-sn-2018--stand-2019-06-30.pdf")
        self.assertEqual((rev["year"], rev["document_type"], rev["revision_date"]), (2018, "jahresbericht", date(2019, 6, 30)))
        both = parse_filename("vsbericht-by-2019-lagebild-zfi--stand-2020-01-15_en.pdf")
        self.assertEqual((both["slug"], both["revision_date"], both["language"]), ("zfi", date(2020, 1, 15), "en"))

    def test_refuses_instead_of_guessing(self):
        for name in [
            "vsbericht-xx-2023.pdf",            # unknown authority
            "vsbericht-2023-poster-x.pdf",      # unknown type
            "vsbericht-2023-broschuere.pdf",    # publication without slug
            "vsbericht-2023-kurzfassung-x.pdf", # variant with slug
            "vsbericht-2023-flyer-stand.pdf",   # slug taken by the earlier-state route
            "vsbericht-sn-2018--stand-2019-13-01.pdf",
            "vsbericht-bw-2025_NEU.pdf",
            "bericht-2023.pdf",
        ]:
            with self.subTest(name=name), self.assertRaises(ValueError):
                parse_filename(name)


class ReadSidecar(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.TemporaryDirectory()
        self.addCleanup(self.dir.cleanup)

    def sidecar(self, name, data):
        pdf = Path(self.dir.name) / name
        if data is not None:
            pdf.with_suffix(".json").write_text(json.dumps(data), encoding="utf-8")
        return pdf, parse_filename(name)

    def test_current_reports_need_none(self):
        self.assertEqual(read_sidecar(*self.sidecar("vsbericht-bw-2025.pdf", None)), {})

    def test_missing_decision_refuses(self):
        with self.assertRaisesRegex(ValueError, "decide on publishing"):
            read_sidecar(*self.sidecar("vsbericht-sn-2018--stand-2019-06-30.pdf", None))
        with self.assertRaisesRegex(ValueError, "'publish'"):
            read_sidecar(*self.sidecar("vsbericht-sn-2018--stand-2019-06-30.pdf", {"revision_note": "x"}))

    def test_unpublished_is_skipped(self):
        self.assertIsNone(read_sidecar(*self.sidecar("vsbericht-st-2012--stand-2013-05-01.pdf", {"publish": False})))

    def test_mandatory_fields(self):
        with self.assertRaisesRegex(ValueError, "revision_note"):
            read_sidecar(*self.sidecar("vsbericht-sn-2018--stand-2019-06-30.pdf", {"publish": True}))
        with self.assertRaisesRegex(ValueError, "title"):
            read_sidecar(*self.sidecar("vsbericht-2023-flyer-x.pdf", {"publish": True}))
        fields = read_sidecar(*self.sidecar("vsbericht-2023-flyer-x.pdf", {"publish": True, "title": "Flyer X"}))
        self.assertEqual(fields, {"title": "Flyer X", "revision_note": None, "source_url": None, "sources": []})

    def test_sources(self):
        name = "vsbericht-2019--stand-2020-07-09.pdf"
        ok = {"kind": "beschluss", "title": "OVG", "date": "2020-11-06", "docket": "OVG 1 S 99.19", "url": "https://example.org/b"}
        fields = read_sidecar(*self.sidecar(name, {"publish": True, "revision_note": "x", "sources": [ok]}))
        self.assertEqual(fields["sources"], [ok])
        for bad, message in (
            ({**ok, "kind": "blog"}, "kind must be"),
            ({**ok, "url": "http://example.org"}, "https url"),
            ({**ok, "date": "06.11.2020"}, "YYYY-MM-DD"),
            ({**ok, "date": "20201106"}, "YYYY-MM-DD"),
            ({**ok, "date": "2020-W45-5"}, "YYYY-MM-DD"),
            ({**ok, "date": "2020-02-30"}, "day is out of range"),
            ({**ok, "court": "OVG"}, "allows only"),
        ):
            with self.assertRaisesRegex(ValueError, message):
                read_sidecar(*self.sidecar(name, {"publish": True, "revision_note": "x", "sources": [bad]}))


if __name__ == "__main__":
    unittest.main()
