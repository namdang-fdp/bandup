"""Small files for the tests, written by hand: nothing here comes from a real paper."""

import io
import zipfile
from collections.abc import Mapping, Sequence

from PIL import Image

W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"'


def pdf(pages: Sequence[str | bytes], extra: str = "") -> bytes:
    """Each page is what it draws, or a JPEG that covers it. Its font is /F."""
    objects: list[bytes] = [b"", b"", b"<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>"]
    kids = []
    for page in pages:
        if isinstance(page, bytes):
            width, height = Image.open(io.BytesIO(page)).size
            objects.append(
                f"<</Type/XObject/Subtype/Image/Width {width}/Height {height}/ColorSpace/DeviceRGB"
                f"/BitsPerComponent 8/Filter/DCTDecode/Length {len(page)}>>stream\n".encode()
                + page
                + b"\nendstream"
            )
            used = f"/XObject<</I {len(objects)} 0 R>>"
            drawing = b"q 595 0 0 842 0 0 cm /I Do Q"
        else:
            used, drawing = "", page.encode("latin-1")
        objects.append(b"<</Length %d>>stream\n%s\nendstream" % (len(drawing), drawing))
        objects.append(
            f"<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Contents {len(objects)} 0 R"
            f"/Resources<</Font<</F 3 0 R>>{used}>>>>".encode()
        )
        kids.append(f"{len(objects)} 0 R")
    objects[0] = b"<</Type/Catalog/Pages 2 0 R>>"
    objects[1] = f"<</Type/Pages/Count {len(kids)}/Kids[{' '.join(kids)}]>>".encode()
    out = io.BytesIO(b"%PDF-1.7\n")
    out.seek(0, io.SEEK_END)
    places = []
    for number, item in enumerate(objects, 1):
        places.append(out.tell())
        out.write(b"%d 0 obj\n%s\nendobj\n" % (number, item))
    start = out.tell()
    out.write(f"xref\n0 {len(objects) + 1}\n0000000000 65535 f \n".encode())
    out.write("".join(f"{place:010} 00000 n \n" for place in places).encode())
    out.write(f"trailer<</Size {len(objects) + 1}/Root 1 0 R{extra}>>\n".encode())
    out.write(f"startxref\n{start}\n%%EOF".encode())
    return out.getvalue()


def lines(*texts: str, top: int = 800, before: str = "") -> str:
    """Draws lines from the top of the page down."""
    shown = " T* ".join(f"({text}) Tj" for text in texts)
    return f"BT /F 11 Tf 14 TL {before} 50 {top} Td {shown} ET"


def photo(form: str = "JPEG", size: tuple[int, int] = (40, 30), color: str = "white") -> bytes:
    file = io.BytesIO()
    Image.new("RGB", size, color).save(file, form)
    return file.getvalue()


def word(body: str, parts: Mapping[str, str] | None = None) -> bytes:
    file = io.BytesIO()
    with zipfile.ZipFile(file, "w", zipfile.ZIP_DEFLATED) as archive:
        archive.writestr("[Content_Types].xml", "<Types/>")
        archive.writestr(
            "word/document.xml", f"<w:document {W}><w:body>{body}</w:body></w:document>"
        )
        for name, text in (parts or {}).items():
            archive.writestr(name, text)
    return file.getvalue()


def paragraph(text: str, look: str = "", run: str = "") -> str:
    return (
        f"<w:p><w:pPr>{look}</w:pPr><w:r><w:rPr>{run}</w:rPr>"
        f'<w:t xml:space="preserve">{text}</w:t></w:r></w:p>'
    )
