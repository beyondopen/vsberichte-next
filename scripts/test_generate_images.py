"""Tests for regenerating page images."""
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from PIL import Image

import generate_images


class Regenerate(unittest.TestCase):
    def test_force_writes_the_images_a_replaced_edition_uses(self):
        with tempfile.TemporaryDirectory() as d:
            pdfs, images = Path(d, "pdfs"), Path(d, "images")
            pdfs.mkdir(), images.mkdir()
            Image.new("RGB", (200, 280), "white").save(pdfs / "vsbericht-2099.pdf")
            for stem in ("vsbericht-2099", "vsbericht-2099.7"):
                (images / f"{stem}_0.png").write_bytes(b"stale")
            with mock.patch.object(generate_images, "PDF_DIR", pdfs), \
                    mock.patch.object(generate_images, "IMAGES_DIR", images), \
                    mock.patch.object(sys, "argv", ["generate_images.py", "vsbericht-2099", "--force"]):
                generate_images.main()
            self.assertNotEqual((images / "vsbericht-2099.7_0.png").read_bytes(), b"stale")
            self.assertEqual((images / "vsbericht-2099_0.png").read_bytes(), b"stale")


if __name__ == "__main__":
    unittest.main()
