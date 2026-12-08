"""Runs against the development database: docker compose run --rm cli python -m unittest test_demote"""
import json
import os
import tempfile
import unittest
from datetime import date
from pathlib import Path

import psycopg2

import demote
from generate_images import image_stem

STEM = "vsbericht-2099"


class DemoteTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        demote.DATA_DIR = Path(self.tmp.name)
        for d in ("pdfs", "images", "wordpos"):
            (demote.DATA_DIR / d).mkdir()
        (demote.DATA_DIR / "pdfs" / f"{STEM}.pdf").write_bytes(b"%PDF current")
        self.conn = psycopg2.connect(os.environ["DATABASE_URL"])
        cur = self.conn.cursor()
        cur.execute(
            """INSERT INTO document (year, jurisdiction, title, file_url, num_pages, document_type, language)
               VALUES (2099, 'Bund', 'Test', %s, 2, 'jahresbericht', 'de') RETURNING id""",
            (f"/pdfs/{STEM}.pdf",),
        )
        self.doc_id = cur.fetchone()[0]
        for i in range(2):
            (demote.DATA_DIR / "images" / f"{STEM}_{i}.jpg").write_bytes(b"image %d" % i)
            (demote.DATA_DIR / "wordpos" / f"{STEM}_{i}.json.gz").write_bytes(b"pos %d" % i)
            cur.execute(
                "INSERT INTO document_page (document_id, page_number, content, file_url) VALUES (%s, %s, '', %s)",
                (self.doc_id, i + 1, f"/images/{STEM}_{i}.jpg"),
            )
        self.conn.commit()

    def tearDown(self):
        cur = self.conn.cursor()
        cur.execute("DELETE FROM document_page WHERE document_id = %s", (self.doc_id,))
        cur.execute("DELETE FROM document WHERE id = %s", (self.doc_id,))
        self.conn.commit()
        self.conn.close()
        self.tmp.cleanup()

    def sidecar(self, **fields):
        path = demote.DATA_DIR / "pdfs" / f"{STEM}--stand-2100-01-02.json"
        path.write_text(json.dumps(fields))

    def test_moves_the_document_to_its_state_and_keeps_the_old_files(self):
        source = {"kind": "urteil", "title": "Urteil", "url": "https://example.org/u"}
        self.sidecar(publish=True, revision_note="Erste Fassung.", source_url="https://example.org/a.pdf", sources=[source])
        plan = demote.plan(self.conn, STEM, date(2100, 1, 2))
        demote.apply(self.conn, STEM, date(2100, 1, 2), *plan[:4])

        cur = self.conn.cursor()
        cur.execute("SELECT file_url, revision_date, revision_note, source_url, sources FROM document WHERE id = %s", (self.doc_id,))
        self.assertEqual(
            cur.fetchone(),
            (f"/pdfs/{STEM}--stand-2100-01-02.pdf", date(2100, 1, 2), "Erste Fassung.", "https://example.org/a.pdf", [source]),
        )
        cur.execute("SELECT file_url FROM document_page WHERE document_id = %s ORDER BY page_number", (self.doc_id,))
        self.assertEqual([r[0] for r in cur.fetchall()], [f"/images/{STEM}--stand-2100-01-02_{i}.jpg" for i in range(2)])
        for name in (f"pdfs/{STEM}--stand-2100-01-02.pdf", f"images/{STEM}--stand-2100-01-02_1.jpg",
                     f"wordpos/{STEM}--stand-2100-01-02_1.json.gz", f"pdfs/{STEM}.pdf", f"images/{STEM}_1.jpg"):
            self.assertTrue((demote.DATA_DIR / name).exists(), name)
        self.assertEqual((demote.DATA_DIR / f"images/{STEM}--stand-2100-01-02_1.jpg").read_bytes(), b"image 1")

    def test_refuses_without_publish_decision(self):
        with self.assertRaisesRegex(ValueError, "missing"):
            demote.plan(self.conn, STEM, date(2100, 1, 2))
        self.sidecar(publish=False)
        with self.assertRaisesRegex(ValueError, "publish: false"):
            demote.plan(self.conn, STEM, date(2100, 1, 2))

    def test_refuses_to_overwrite_other_files(self):
        self.sidecar(publish=True, revision_note="Erste Fassung.")
        (demote.DATA_DIR / "images" / f"{STEM}--stand-2100-01-02_0.jpg").write_bytes(b"something else")
        with self.assertRaisesRegex(ValueError, "other files exist"):
            demote.plan(self.conn, STEM, date(2100, 1, 2))

    def test_demotes_an_edition_whose_images_carry_its_id(self):
        cur = self.conn.cursor()
        for i in range(2):
            old = demote.DATA_DIR / "images" / f"{STEM}_{i}.jpg"
            old.rename(old.with_name(f"{STEM}.{self.doc_id}_{i}.jpg"))
            pos = demote.DATA_DIR / "wordpos" / f"{STEM}_{i}.json.gz"
            pos.rename(pos.with_name(f"{STEM}.{self.doc_id}_{i}.json.gz"))
        cur.execute("UPDATE document_page SET file_url = replace(file_url, %s, %s) WHERE document_id = %s",
                    (f"{STEM}_", f"{STEM}.{self.doc_id}_", self.doc_id))
        self.conn.commit()
        self.sidecar(publish=True, revision_note="Erste Fassung.")
        plan = demote.plan(self.conn, STEM, date(2100, 1, 2))
        demote.apply(self.conn, STEM, date(2100, 1, 2), *plan[:4])
        cur.execute("SELECT file_url FROM document_page WHERE document_id = %s ORDER BY page_number", (self.doc_id,))
        self.assertEqual([r[0] for r in cur.fetchall()], [f"/images/{STEM}--stand-2100-01-02_{i}.jpg" for i in range(2)])
        self.assertTrue((demote.DATA_DIR / "wordpos" / f"{STEM}--stand-2100-01-02_1.json.gz").exists())

    def test_image_stem_prefers_the_latest_replaced_edition(self):
        images = demote.DATA_DIR / "images"
        pdf = demote.DATA_DIR / "pdfs" / f"{STEM}.pdf"
        self.assertEqual(image_stem(pdf, images), STEM)
        for doc_id in (7, 12):
            (images / f"{STEM}.{doc_id}_0.jpg").write_bytes(b"")
        (images / f"{STEM}-kurzfassung.99_0.jpg").write_bytes(b"")
        self.assertEqual(image_stem(pdf, images), f"{STEM}.12")

    def test_state_name_keeps_the_language_last(self):
        self.assertEqual(demote.state_stem("vsbericht-be-2008_en", date(2009, 1, 1)), "vsbericht-be-2008--stand-2009-01-01_en")


if __name__ == "__main__":
    unittest.main()
