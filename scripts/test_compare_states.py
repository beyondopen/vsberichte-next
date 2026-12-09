"""Runs against the development database: docker compose run --rm cli python -m unittest test_compare_states"""
import json
import os
import tempfile
import unittest
from pathlib import Path

import psycopg2
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas

import compare_states

FILLER = "Die Behörde beobachtet Bestrebungen gegen die freiheitliche demokratische Grundordnung im Berichtsjahr."
REMOVED = "Die Gruppe Beispielverein wird als gesichert extremistisch eingestuft und bleibt Beobachtungsobjekt der Behörde."
ADDED = "Nach dem Beschluss des Verwaltungsgerichts darf die Gruppe in diesem Bericht nicht mehr genannt werden."


def write_pdf(path, pages):
    c = canvas.Canvas(str(path), pagesize=A4)
    for lines in pages:
        y = 800
        for line in lines:
            c.drawString(50, y, line)
            y -= 16
        c.showPage()
    c.save()


class CompareStatesTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.data = Path(self.tmp.name)
        (self.data / "pdfs").mkdir()
        write_pdf(self.data / "pdfs/vsbericht-2099--stand-2100-01-02.pdf", [[FILLER] * 3, [FILLER, REMOVED, FILLER]])
        write_pdf(self.data / "pdfs/vsbericht-2099.pdf", [[FILLER] * 3, [FILLER, FILLER], [ADDED]])
        self.conn = psycopg2.connect(os.environ["DATABASE_URL"])
        cur = self.conn.cursor()
        self.ids = []
        for url, day in (("/pdfs/vsbericht-2099--stand-2100-01-02.pdf", "2100-01-02"), ("/pdfs/vsbericht-2099.pdf", None)):
            cur.execute(
                """INSERT INTO document (year, jurisdiction, title, file_url, num_pages, document_type, language, revision_date)
                   VALUES (2099, 'Bund', 'Test', %s, 2, 'jahresbericht', 'de', %s) RETURNING id""",
                (url, day),
            )
            self.ids.append(cur.fetchone()[0])
        self.conn.commit()

    def tearDown(self):
        cur = self.conn.cursor()
        cur.execute("DELETE FROM document WHERE id = ANY(%s)", (self.ids,))
        self.conn.commit()
        self.conn.close()
        self.tmp.cleanup()

    def test_stores_removed_and_added_passages_with_pages(self):
        written = compare_states.store_for_document(self.conn, self.data, self.ids[1])
        self.assertEqual(written, ["vsbericht-2099--stand-2100-01-02"])
        result = json.loads((self.data / "comparisons/vsbericht-2099--stand-2100-01-02.json").read_text())
        self.assertEqual((result["earlier_id"], result["current_id"]), tuple(self.ids))
        self.assertEqual(result["pages"], [2, 3])
        texts = [(b["removed"]["text"], b["added"]["text"]) for b in result["blocks"]]
        self.assertEqual(len(texts), 2, texts)
        removed = next(b for b in result["blocks"] if b["removed"]["words"])
        added = next(b for b in result["blocks"] if b["added"]["words"])
        self.assertEqual(removed["removed"]["text"], REMOVED)
        self.assertEqual(removed["first_pages"], [2, 2])
        self.assertEqual(removed["second_pages"], [2, 2])
        self.assertEqual(added["added"]["text"], ADDED)
        self.assertEqual(added["second_pages"], [3, 3])
        self.assertEqual(added["first_pages"], [2, 2])

    def test_earlier_state_alone_is_refreshed_and_orphans_are_skipped(self):
        self.assertEqual(compare_states.store_for_document(self.conn, self.data, self.ids[0]), ["vsbericht-2099--stand-2100-01-02"])
        cur = self.conn.cursor()
        cur.execute("UPDATE document SET revision_date = '2100-02-03', file_url = '/pdfs/x--stand-2100-02-03.pdf' WHERE id = %s", (self.ids[1],))
        self.conn.commit()
        self.assertEqual(compare_states.store_for_document(self.conn, self.data, self.ids[0]), [])

    def test_a_failed_refresh_leaves_no_stale_comparison(self):
        compare_states.store_for_document(self.conn, self.data, self.ids[1])
        target = self.data / "comparisons/vsbericht-2099--stand-2100-01-02.json"
        self.assertTrue(target.exists())
        (self.data / "pdfs/vsbericht-2099.pdf").unlink()
        with self.assertRaises(Exception):
            compare_states.store_for_document(self.conn, self.data, self.ids[1])
        self.assertFalse(target.exists())

    def test_a_failed_refresh_drops_every_affected_comparison(self):
        # Two earlier states of the same current report; the first one to be compared fails
        write_pdf(self.data / "pdfs/vsbericht-2099--stand-2100-03-04.pdf", [[FILLER] * 3, [FILLER, FILLER]])
        cur = self.conn.cursor()
        cur.execute(
            """INSERT INTO document (year, jurisdiction, title, file_url, num_pages, document_type, language, revision_date)
               VALUES (2099, 'Bund', 'Test', '/pdfs/vsbericht-2099--stand-2100-03-04.pdf', 2, 'jahresbericht', 'de',
                       '2100-03-04') RETURNING id""")
        self.ids.append(cur.fetchone()[0])
        self.conn.commit()
        compare_states.store_for_document(self.conn, self.data, self.ids[1])
        later = self.data / "comparisons/vsbericht-2099--stand-2100-03-04.json"
        self.assertTrue(later.exists())
        (self.data / "pdfs/vsbericht-2099--stand-2100-01-02.pdf").unlink()
        with self.assertRaises(Exception):
            compare_states.store_for_document(self.conn, self.data, self.ids[1])
        self.assertFalse(later.exists())

    def test_a_few_empty_pages_are_fine(self):
        # A healthy report: one blank divider among ten pages of text
        write_pdf(self.data / "pdfs/vsbericht-2099.pdf", [[FILLER] * 3] * 9 + [[""]])
        self.assertEqual(compare_states.store_for_document(self.conn, self.data, self.ids[1]), ["vsbericht-2099--stand-2100-01-02"])

    def test_no_comparison_without_a_text_layer(self):
        write_pdf(self.data / "pdfs/vsbericht-2099.pdf", [[FILLER] * 3] * 5 + [[""]] * 2)
        target = self.data / "comparisons/vsbericht-2099--stand-2100-01-02.json"
        target.parent.mkdir()
        target.write_text("{}")
        with self.assertRaises(compare_states.IncompleteComparison) as raised:
            compare_states.store_for_document(self.conn, self.data, self.ids[1])
        self.assertEqual(raised.exception.skipped, ["vsbericht-2099--stand-2100-01-02"])
        self.assertFalse(target.exists())


if __name__ == "__main__":
    unittest.main()
