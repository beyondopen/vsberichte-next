"""Tests for the incremental PDF ZIP."""
import os
import tempfile
import unittest
import zipfile
from pathlib import Path

import create_zips


class PdfZip(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.TemporaryDirectory()
        self.addCleanup(self.dir.cleanup)
        root = Path(self.dir.name)
        create_zips.PDF_DIR = root / "pdfs"
        create_zips.ZIP_DIR = root / "zips"
        create_zips.PDF_DIR.mkdir()

    def pdf(self, name, content, mtime):
        path = create_zips.PDF_DIR / name
        path.write_bytes(content)
        os.utime(path, (mtime, mtime))

    def zipped(self):
        with zipfile.ZipFile(create_zips.ZIP_DIR / "vsberichte.zip") as zf:
            return {i.filename: zf.read(i) for i in zf.infolist()}

    def test_appends_new_files(self):
        self.pdf("a.pdf", b"aaaa", 1_700_000_000)
        create_zips._build_pdf_zip(False)
        self.pdf("b.pdf", b"bb", 1_700_000_000)
        create_zips._build_pdf_zip(False)
        self.assertEqual(self.zipped(), {"a.pdf": b"aaaa", "b.pdf": b"bb"})

    def test_replaced_file_of_same_size_is_rebuilt(self):
        self.pdf("a.pdf", b"old!", 1_700_000_000)
        create_zips._build_pdf_zip(False)
        self.pdf("a.pdf", b"new!", 1_700_000_100)
        create_zips._build_pdf_zip(False)
        self.assertEqual(self.zipped(), {"a.pdf": b"new!"})

    def test_odd_second_mtime_counts_as_unchanged(self):
        self.pdf("a.pdf", b"aaaa", 1_700_000_001)
        create_zips._build_pdf_zip(False)
        before = (create_zips.ZIP_DIR / "vsberichte.zip").stat().st_mtime_ns
        create_zips._build_pdf_zip(False)
        self.assertEqual((create_zips.ZIP_DIR / "vsberichte.zip").stat().st_mtime_ns, before)


if __name__ == "__main__":
    unittest.main()
