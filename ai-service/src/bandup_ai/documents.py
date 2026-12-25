"""Reads the files of strangers: Word, PDF and pictures. Runs as a program of its own.

A broken or hostile file can hang or crash a parser, and no thread can be stopped from outside. So
media.py starts this with a time limit, gives it the file on standard input and none of the
service's secrets, and only believes the JSON that comes back.

    python -I -m bandup_ai.documents read 1 30 < file
    python -I -m bandup_ai.documents render 2 < file
"""

import base64
import io
import json
import math
import re
import resource
import sys
import zipfile
from collections.abc import Iterator
from dataclasses import asdict, dataclass, field
from pathlib import Path
from typing import IO, Any
from xml.etree import ElementTree  # noqa: S405 - see _Builder

import pypdfium2 as pdfium
import pypdfium2.raw as pdfium_c
from PIL import Image, ImageOps

MAX_PAGES = 30
# A dense page of a paper has about 5,000.
MAX_CHARACTERS = 120_000
# Below this a page with something drawn on it is a picture of a page.
MIN_CHARACTERS = 40
# The same when one picture covers most of the page.
MAX_STAMP = 400
MAX_PIXELS = 50_000_000
# What a model looks at, see operations.py.
MAX_SIDE = 2048
MAX_TILES = 2500
# What one part of a Word file may unpack to. A book of 300 pages has about 5 MB.
MAX_XML = 20 * 1024 * 1024
# The container has 384 MB and the service itself takes about 110. A page of a scan needs 80 here, a
# PNG of 12 megapixels 150. Larger photos are made smaller by the browser before they are sent.
MEMORY = 256 * 1024 * 1024
CPU_SECONDS = 40

WORD = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
FALLBACK = "{http://schemas.openxmlformats.org/markup-compatibility/2006}Fallback"
MAX_PIECES = 200


class Refused(Exception):
    """This file can never be read. Carries only a short code, which the backend shows."""


@dataclass
class Page:
    number: int
    text: str
    # Pieces of the text that a person does not see in the file. They are in the text too.
    hidden: list[str] = field(default_factory=list)
    # Has to be read from its picture.
    scan: bool = False


@dataclass
class Document:
    format: str
    page_count: int
    pages: list[Page]


def read(file: IO[bytes], first: int, last: int | None) -> Document:
    head = file.read(1024)
    file.seek(0)
    if b"%PDF-" in head:
        return _pdf(file, first, last)
    if head.startswith(b"PK\x03\x04"):
        return _word(file)
    if head.startswith(b"\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1"):
        # A Word file with a password is stored like the .doc files of before 2007.
        locked = "EncryptedPackage".encode("utf-16-le") in file.read()
        raise Refused("FILE_LOCKED" if locked else "FILE_TYPE")
    if head.startswith((b"\xff\xd8\xff", b"\x89PNG\r\n\x1a\n")) or (
        head.startswith(b"RIFF") and head[8:12] == b"WEBP"
    ):
        _picture(file)
        return Document("IMAGE", 1, [Page(1, "", scan=True)])
    raise Refused("FILE_TYPE")


def render(file: IO[bytes], number: int) -> Image.Image:
    """What a person sees on this page, as large as a model can use it."""
    if b"%PDF-" not in file.read(1024):
        file.seek(0)
        return _photo(_picture(file))
    file.seek(0)
    pdf = _open_pdf(file)
    if number > len(pdf):
        raise Refused("FILE_PAGES")
    try:
        page = pdf[number - 1]
        _measured(page)
        width, height = page.get_size()
        if min(width, height) <= 0:
            raise Refused("FILE_BROKEN")
        picture: Image.Image = page.render(scale=_scale(width, height)).to_pil()
    except pdfium.PdfiumError:
        raise Refused("FILE_BROKEN") from None
    return picture.convert("RGB")


def _scale(width: float, height: float) -> float:
    """To the most tiles of 32 pixels a model looks at. More would be paid for and thrown away."""
    scale = min(MAX_SIDE / max(width, height), math.sqrt(MAX_TILES * 32 * 32 / (width * height)))
    while math.ceil(width * scale / 32) * math.ceil(height * scale / 32) > MAX_TILES:
        scale *= 0.99
    return scale


def _clean(text: str) -> str:
    """Without what JSON or Postgres cannot hold, and without the marks PDFium leaves."""
    text = text.encode("utf-16-le", "surrogatepass").decode("utf-16-le", "replace")
    # A word cut at the end of a line.
    text = re.sub("[\x02\ufffe]\\s*", "-\n", text.replace("\r\n", "\n").replace("\r", "\n"))
    text = "".join(c for c in text if c in "\n\t" or (c >= " " and not "\x7f" <= c <= "\x9f"))
    return re.sub(r"\n{3,}", "\n\n", re.sub(r"[ \t]+\n", "\n", text)).strip()


def _pieces(pieces: list[str]) -> list[str]:
    cleaned = (_clean(piece)[:1000] for piece in pieces)
    return [piece for piece in cleaned if piece][:MAX_PIECES]


# PDF


def _open_pdf(file: IO[bytes]) -> pdfium.PdfDocument:
    try:
        return pdfium.PdfDocument(file)
    except pdfium.PdfiumError as error:
        locked = error.err_code in (pdfium_c.FPDF_ERR_PASSWORD, pdfium_c.FPDF_ERR_SECURITY)
        raise Refused("FILE_LOCKED" if locked else "FILE_BROKEN") from None


def _pdf(file: IO[bytes], first: int, last: int | None) -> Document:
    pdf = _open_pdf(file)
    count = len(pdf)
    if not count:
        raise Refused("FILE_BROKEN")
    last = min(last or count, count)
    if first > last:
        raise Refused("FILE_PAGES")
    if last - first >= MAX_PAGES:
        raise Refused("FILE_TOO_LONG")
    pages: list[Page] = []
    size = 0
    for number in range(first, last + 1):
        try:
            page = _pdf_page(pdf, number)
        except pdfium.PdfiumError:
            raise Refused("FILE_BROKEN") from None
        size += len(page.text)
        if size > MAX_CHARACTERS:
            raise Refused("FILE_TOO_LONG")
        pages.append(page)
    return Document("PDF", count, pages)


def _pdf_page(pdf: pdfium.PdfDocument, number: int) -> Page:
    page = pdf[number - 1]
    text_page = page.get_textpage()
    text = _clean(text_page.get_text_range())
    area = page.get_cropbox()
    hidden: list[str] = []
    drawn = covered = False
    # Where the last hidden piece stands, while nothing visible has come after it.
    base: float | None = None
    for item in page.get_objects(textpage=text_page):
        if item.type != pdfium_c.FPDF_PAGEOBJ_TEXT:
            drawn = drawn or item.type != pdfium_c.FPDF_PAGEOBJ_FORM
            covered = covered or (
                item.type == pdfium_c.FPDF_PAGEOBJ_IMAGE and _covers(item.get_bounds(), area)
            )
            continue
        if not _invisible(item, area):
            base = None
            continue
        piece, bottom = _object_text(item), item.get_bounds()[1]
        # A sentence is often many objects in a row.
        if base is not None and len(hidden[-1]) < 500:
            hidden[-1] += piece if abs(bottom - base) < 3 else f" {piece}"
        else:
            hidden.append(piece)
        base = bottom
    hidden = _pieces(hidden)
    seen = len(re.sub(r"\s", "", text)) - sum(len(re.sub(r"\s", "", h)) for h in hidden)
    # A scan often carries a line of text with the address of the website it comes from.
    scan = (seen < (MAX_STAMP if covered else MIN_CHARACTERS) and drawn) or _garbled(text)
    if scan:
        _measured(page)
    page.close()
    return Page(number, text, hidden, scan)


def _measured(page: pdfium.PdfPage) -> None:
    pixels = 0
    for item in page.get_objects(filter=(pdfium_c.FPDF_PAGEOBJ_IMAGE,)):
        width, height = item.get_px_size()
        pixels += width * height
    if pixels > MAX_PIXELS:
        raise Refused("FILE_TOO_DETAILED")


def _object_text(item: Any) -> str:
    try:
        return str(item.extract())
    except pdfium.PdfiumError:
        return ""


def _invisible(item: Any, area: tuple[float, float, float, float]) -> bool:
    mode = pdfium_c.FPDFTextObj_GetTextRenderMode(item)
    if mode in (pdfium_c.FPDF_TEXTRENDERMODE_INVISIBLE, pdfium_c.FPDF_TEXTRENDERMODE_CLIP):
        return True
    red, green, blue, alpha = (pdfium_c.c_uint() for _ in range(4))
    if (
        mode in (pdfium_c.FPDF_TEXTRENDERMODE_FILL, pdfium_c.FPDF_TEXTRENDERMODE_FILL_CLIP)
        and pdfium_c.FPDFPageObj_GetFillColor(item, red, green, blue, alpha)
        # White on a dark box is seen, but nothing here can tell. A person looks at it.
        and (min(red.value, green.value, blue.value) >= 250 or alpha.value <= 10)
    ):
        return True
    if item.level:
        return False  # Its place is relative to the form it is in.
    left, bottom, right, top = item.get_bounds()
    if right <= area[0] or left >= area[2] or top <= area[1] or bottom >= area[3]:
        return True
    return bool(0 < top - bottom < 1)


def _covers(
    box: tuple[float, float, float, float], area: tuple[float, float, float, float]
) -> bool:
    width = min(box[2], area[2]) - max(box[0], area[0])
    height = min(box[3], area[3]) - max(box[1], area[1])
    page = (area[2] - area[0]) * (area[3] - area[1])
    return width > 0 and height > 0 and width * height > 0.6 * page


def _garbled(text: str) -> bool:
    """Some PDFs say how letters look but not which they are."""
    odd = sum(c == "\ufffd" or "\ue000" <= c <= "\uf8ff" for c in text)
    return odd > 0.1 * len(text)


# Word


class _Builder(ElementTree.TreeBuilder):
    """Entities need a DOCTYPE, which no Word file has. Without one nothing outside is opened."""

    def doctype(self, name: str, pubid: str | None, system: str | None) -> None:
        raise Refused("FILE_BROKEN")


def _xml(archive: zipfile.ZipFile, name: str) -> ElementTree.Element | None:
    try:
        member = archive.open(name)
    except KeyError:
        return None
    with member:
        # The size in the header is only what the file says about itself.
        data = member.read(MAX_XML + 1)
    if len(data) > MAX_XML:
        raise Refused("FILE_TOO_LONG")
    parser = ElementTree.XMLParser(target=_Builder())  # noqa: S314 - see _Builder
    parser.feed(data)
    root: ElementTree.Element = parser.close()
    return root


def _word(file: IO[bytes]) -> Document:
    try:
        with zipfile.ZipFile(file) as archive:
            names = archive.namelist()
            if "word/document.xml" not in names:
                raise Refused("FILE_TYPE")
            text, hidden = _word_text(archive, names)
    except (
        zipfile.BadZipFile,
        zipfile.LargeZipFile,
        ElementTree.ParseError,
        NotImplementedError,
        RuntimeError,  # A member with a password.
        EOFError,
        OSError,
        ValueError,
        zipfile.zlib.error,  # type: ignore[attr-defined]
    ):
        raise Refused("FILE_BROKEN") from None
    if len(text) > MAX_CHARACTERS:
        raise Refused("FILE_TOO_LONG")
    return Document("WORD", 1, [Page(1, text, hidden)])


def _word_text(archive: zipfile.ZipFile, names: list[str]) -> tuple[str, list[str]]:
    styles = _Styles(_xml(archive, "word/styles.xml"))
    numbers = _Numbers(_xml(archive, "word/numbering.xml"))
    hidden: list[str] = []
    blocks: list[str] = []
    around = [
        n for n in names if re.fullmatch(r"word/(header|footer|footnotes|endnotes).*\.xml", n)
    ]
    for name in ["word/document.xml", *sorted(around)]:
        root = _xml(archive, name)
        if root is not None:
            blocks += _blocks(root, styles, numbers, hidden)
    # Shown in the margin of Word and nowhere on the paper.
    comments = _xml(archive, "word/comments.xml")
    if comments is not None:
        found = _blocks(comments, styles, numbers, [])
        blocks += found
        hidden += found
    return _clean("\n".join(blocks)), _pieces(hidden)


def _on(element: ElementTree.Element | None) -> bool:
    return element is not None and element.get(WORD + "val", "1") not in ("0", "false", "off")


def _unseen(look: ElementTree.Element | None) -> bool:
    if look is None:
        return False
    if _on(look.find(WORD + "vanish")) or _on(look.find(WORD + "webHidden")):
        return True
    color, size = look.find(WORD + "color"), look.find(WORD + "sz")
    if color is not None and re.fullmatch("([Ff][A-Fa-f]){3}", color.get(WORD + "val", "")):
        return True
    # In half points.
    return size is not None and size.get(WORD + "val", "") in ("1", "2", "3")


class _Styles:
    def __init__(self, root: ElementTree.Element | None) -> None:
        self._styles = (
            {} if root is None else {s.get(WORD + "styleId"): s for s in root.iter(WORD + "style")}
        )

    def _line(self, name: str | None) -> Iterator[ElementTree.Element]:
        """The style and those it is based on."""
        for _ in range(10):
            style = self._styles.get(name)
            if style is None:
                return
            yield style
            based = style.find(WORD + "basedOn")
            name = None if based is None else based.get(WORD + "val")

    def unseen(self, name: str | None) -> bool:
        return any(_unseen(style.find(WORD + "rPr")) for style in self._line(name))

    def numbering(self, name: str | None) -> ElementTree.Element | None:
        for style in self._line(name):
            found = style.find(f"{WORD}pPr/{WORD}numPr")
            if found is not None:
                return found
        return None


class _Numbers:
    """The "1." and "A." that Word counts by itself are not in the text of the file."""

    def __init__(self, root: ElementTree.Element | None) -> None:
        self._levels: dict[str, dict[int, tuple[str, str, int]]] = {}
        self._lists: dict[str, str] = {}
        self._counts: dict[str, dict[int, int]] = {}
        if root is None:
            return
        for kind in root.iter(WORD + "abstractNum"):
            self._levels[kind.get(WORD + "abstractNumId", "")] = {
                int(level.get(WORD + "ilvl", "0")): (
                    _value(level, "numFmt", "decimal"),
                    _value(level, "lvlText", ""),
                    int(_value(level, "start", "1")),
                )
                for level in kind.iter(WORD + "lvl")
            }
        for number in root.iter(WORD + "num"):
            self._lists[number.get(WORD + "numId", "")] = _value(number, "abstractNumId", "")

    def label(self, numbering: ElementTree.Element | None) -> str:
        if numbering is None:
            return ""
        name = _value(numbering, "numId", "")
        depth = int(_value(numbering, "ilvl", "0"))
        levels = self._levels.get(self._lists.get(name, ""), {})
        if depth not in levels:
            return ""
        counts = self._counts.setdefault(name, {})
        counts[depth] = counts.get(depth, levels[depth][2] - 1) + 1
        for deeper in [d for d in counts if d > depth]:
            del counts[deeper]
        form, pattern, _ = levels[depth]
        if form == "bullet":
            return "- "
        if form == "none":
            return ""

        def counted(match: re.Match[str]) -> str:
            level = int(match.group(1)) - 1
            if level not in levels:
                return ""
            return _written(counts.get(level, levels[level][2]), levels[level][0])

        label = re.sub(r"%(\d)", counted, pattern)
        return f"{label} " if label else ""


def _value(parent: ElementTree.Element, name: str, default: str) -> str:
    found = parent.find(WORD + name)
    return default if found is None else found.get(WORD + "val", default)


def _written(number: int, form: str) -> str:
    if form in ("upperLetter", "lowerLetter") and number > 0:
        letter = chr(ord("A") + (number - 1) % 26) * ((number - 1) // 26 + 1)
        return letter if form == "upperLetter" else letter.lower()
    if form in ("upperRoman", "lowerRoman") and 0 < number < 100:
        tens = ["", "X", "XX", "XXX", "XL", "L", "LX", "LXX", "LXXX", "XC"][number // 10]
        ones = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX"][number % 10]
        return tens + ones if form == "upperRoman" else (tens + ones).lower()
    return str(number)


def _blocks(
    root: ElementTree.Element, styles: _Styles, numbers: _Numbers, hidden: list[str]
) -> list[str]:
    """One text for each paragraph and each row of a table."""
    blocks: list[str] = []
    for element in root:
        if element.tag == WORD + "p":
            blocks.append(_paragraph(element, styles, numbers, hidden))
        elif element.tag == WORD + "tr":
            cells = (
                " / ".join(filter(None, _blocks(cell, styles, numbers, hidden)))
                for cell in element.iter(WORD + "tc")
            )
            blocks.append(" | ".join(cells))
        elif element.tag != FALLBACK:
            blocks += _blocks(element, styles, numbers, hidden)
    return blocks


def _paragraph(
    paragraph: ElementTree.Element, styles: _Styles, numbers: _Numbers, hidden: list[str]
) -> str:
    look = paragraph.find(WORD + "pPr")
    style = None if look is None else _value(look, "pStyle", "") or None
    numbering = None if look is None else look.find(WORD + "numPr")
    if numbering is None:
        numbering = styles.numbering(style)
    vanished = styles.unseen(style)
    text: list[str] = []
    boxes: list[str] = []
    together = False

    def walk(element: ElementTree.Element, unseen: bool) -> None:
        nonlocal together
        for child in element:
            tag = child.tag
            if tag == FALLBACK:
                continue  # The same text box once more, for old programs.
            if tag == WORD + "r":
                run = child.find(WORD + "rPr")
                named = None if run is None else _value(run, "rStyle", "") or None
                walk(child, unseen or _unseen(run) or styles.unseen(named))
            elif tag in (WORD + "del", WORD + "moveFrom"):
                walk(child, True)
            elif tag == WORD + "txbxContent":
                boxes.extend(_blocks(child, styles, numbers, hidden))
            elif tag in (WORD + "t", WORD + "delText"):
                piece = child.text or ""
                text.append(piece)
                if unseen and together:
                    hidden[-1] += piece
                elif unseen:
                    hidden.append(piece)
                together = unseen
            elif tag == WORD + "tab":
                text.append("\t")
            elif tag in (WORD + "br", WORD + "cr"):
                text.append("\n")
            elif tag == WORD + "noBreakHyphen":
                text.append("-")
            elif tag in (WORD + "drawing", WORD + "pict"):
                before = len(boxes)
                walk(child, unseen)
                if len(boxes) == before:
                    text.append("[Image]")
            else:
                walk(child, unseen)

    walk(paragraph, vanished)
    written = "".join(text)
    label = numbers.label(numbering) if written.strip() else ""
    return "\n".join([label + written, *boxes])


# Pictures


def _picture(file: IO[bytes]) -> Image.Image:
    Image.MAX_IMAGE_PIXELS = None  # Checked here, before anything is unpacked.
    try:
        picture = Image.open(file, formats=("JPEG", "PNG", "WEBP"))
    except OSError, ValueError, SyntaxError:
        raise Refused("FILE_BROKEN") from None
    if picture.width * picture.height > MAX_PIXELS:
        raise Refused("FILE_TOO_DETAILED")
    return picture


def _photo(picture: Image.Image) -> Image.Image:
    # Unpacks a JPEG at half the size or less, when that is still enough.
    picture.draft("RGB", (MAX_SIDE, MAX_SIDE))
    try:
        ImageOps.exif_transpose(picture, in_place=True)
        if picture.has_transparency_data:
            seen = picture.convert("RGBA")
            picture = Image.new("RGB", seen.size, "white")
            picture.paste(seen, mask=seen)
        scale = min(1, _scale(*picture.size))
        size = (max(1, int(picture.width * scale)), max(1, int(picture.height * scale)))
        return picture.convert("RGB").resize(size, Image.Resampling.LANCZOS)
    except OSError, ValueError, SyntaxError:
        raise Refused("FILE_BROKEN") from None


def _jpeg(picture: Image.Image) -> dict[str, Any]:
    file = io.BytesIO()
    picture.save(file, "JPEG", quality=85)
    return {
        "width": picture.width,
        "height": picture.height,
        "jpeg": base64.b64encode(file.getvalue()).decode(),
    }


def main(arguments: list[str]) -> None:
    # The first to go when memory runs out. MEMORY has to keep it from coming to that: once, a
    # picture that took 400 MB ended the whole container anyway.
    Path("/proc/self/oom_score_adj").write_text("1000")
    resource.setrlimit(resource.RLIMIT_AS, (MEMORY, MEMORY))
    resource.setrlimit(resource.RLIMIT_CPU, (CPU_SECONDS, CPU_SECONDS))
    resource.setrlimit(resource.RLIMIT_FSIZE, (0, 0))
    file = io.BufferedReader(io.FileIO(0, closefd=False))
    action, *numbers = arguments
    try:
        answer: dict[str, Any]
        if action == "render":
            answer = _jpeg(render(file, int(numbers[0])))
        else:
            answer = asdict(read(file, int(numbers[0]), int(numbers[1]) or None))
    except Refused as refusal:
        answer = {"refused": str(refusal)}
    except MemoryError:
        answer = {"refused": "FILE_TOO_DETAILED"}
    sys.stdout.write(json.dumps(answer))


if __name__ == "__main__":
    main(sys.argv[1:])
