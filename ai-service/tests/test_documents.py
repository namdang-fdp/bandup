import io
import zipfile

import pytest
from files import W, lines, paragraph, pdf, word
from PIL import Image

from bandup_ai import documents
from bandup_ai.documents import Document, Refused, read


def opened(data: bytes, first: int = 1, last: int | None = None) -> Document:
    return read(io.BytesIO(data), first, last)


def refusal(data: bytes, first: int = 1, last: int | None = None) -> str:
    with pytest.raises(Refused) as refused:
        opened(data, first, last)
    return str(refused.value)


def picture(form: str = "JPEG", size: tuple[int, int] = (40, 30)) -> bytes:
    file = io.BytesIO()
    Image.new("RGB", size, "white").save(file, form)
    return file.getvalue()


LONG = "Each year thousands of young people pay to spend a few weeks helping."


def test_reads_the_chosen_pages_of_a_pdf() -> None:
    file = pdf([lines(f"Page {n}", LONG, "a word is develop-", "ed here") for n in range(1, 5)])
    found = opened(file, 2, 3)
    assert (found.format, found.page_count) == ("PDF", 4)
    assert [page.number for page in found.pages] == [2, 3]
    assert found.pages[0].text == f"Page 2\n{LONG}\na word is develop-\ned here"
    assert found.pages[0].hidden == [] and not found.pages[0].scan
    assert len(opened(file, 4, 9).pages) == 1


def test_a_pdf_says_what_nobody_sees() -> None:
    page = " ".join(
        [
            lines(LONG),
            lines("white words", top=600, before="1 1 1 rg"),
            lines("seen again", top=560, before="0 g"),
            lines("no ink", top=500, before="3 Tr"),
            lines("far away", top=900, before="0 Tr"),
            lines("back", top=450),
            "BT /F 0.5 Tf 50 400 Td (dust) Tj ET",
        ]
    )
    found = opened(pdf([page])).pages[0]
    assert found.hidden == ["white words", "no ink far away", "dust"]
    # The reader of the text sees everything the model sees.
    for words in ("white words", "no ink", "far away", "dust", LONG):
        assert words in found.text


def test_a_page_without_letters_is_a_scan() -> None:
    layer = lines("letters that a scanner put under its picture", LONG, before="3 Tr")
    file = pdf([picture(), "", lines(LONG), f"0 0 595 842 re f {layer}"])
    assert [page.scan for page in opened(file).pages] == [True, False, False, True]


def test_limits_of_a_pdf(monkeypatch: pytest.MonkeyPatch) -> None:
    file = pdf([lines(LONG)] * 31)
    assert refusal(file) == "FILE_TOO_LONG"
    assert len(opened(file, 2).pages) == 30
    assert refusal(file, 32) == "FILE_PAGES"
    monkeypatch.setattr(documents, "MAX_CHARACTERS", 100)
    assert refusal(file, 1, 2) == "FILE_TOO_LONG"


def test_pdfs_that_cannot_be_opened() -> None:
    assert refusal(b"%PDF-1.7 and nothing else") == "FILE_BROKEN"
    locked = pdf(
        [lines(LONG)],
        "/ID[<00><00>]/Encrypt<</Filter/Standard/V 1/R 2/Length 40/P -4"
        f"/O<{'11' * 32}>/U<{'22' * 32}>>>",
    )
    assert refusal(locked) == "FILE_LOCKED"


def test_only_the_bytes_say_what_a_file_is() -> None:
    assert refusal(b"MZ\x90 a program") == "FILE_TYPE"
    old = b"\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1"
    assert refusal(old + bytes(600)) == "FILE_TYPE"
    assert refusal(old + bytes(600) + "EncryptedPackage".encode("utf-16-le")) == "FILE_LOCKED"
    other = io.BytesIO()
    with zipfile.ZipFile(other, "w") as archive:
        archive.writestr("xl/workbook.xml", "<x/>")
    assert refusal(other.getvalue()) == "FILE_TYPE"
    assert refusal(word(paragraph("x"))[:200]) == "FILE_BROKEN"


@pytest.mark.parametrize("form", ["JPEG", "PNG", "WEBP"])
def test_a_picture_is_one_scanned_page(form: str) -> None:
    found = opened(picture(form))
    assert found.format == "IMAGE"
    assert [(page.number, page.text, page.scan) for page in found.pages] == [(1, "", True)]


def test_pictures_are_measured_before_they_are_unpacked() -> None:
    # 1 MB on disk would be 1.2 GB in memory.
    file = io.BytesIO()
    Image.new("1", (20_000, 20_000)).save(file, "PNG")
    assert refusal(file.getvalue()) == "FILE_TOO_DETAILED"
    assert refusal(b"\xff\xd8\xff\xe0 nothing") == "FILE_BROKEN"


def test_reads_word_as_it_looks() -> None:
    def item(text: str, depth: int) -> str:
        look = f'<w:numPr><w:ilvl w:val="{depth}"/><w:numId w:val="7"/></w:numPr>'
        return paragraph(text, look)

    cell = "<w:tc>{}</w:tc>".format
    body = (
        paragraph("READING PASSAGE 1", '<w:pStyle w:val="Title"/>')
        + item("Why do people go?", 0)
        + item("money", 1)
        + item("holidays", 1)
        + item("What is odd?", 0)
        + item("nothing", 1)
        + f"<w:tbl><w:tr>{cell(paragraph('1'))}{cell(paragraph('A'))}</w:tr></w:tbl>"
        + "<w:p><w:r><w:t>a</w:t><w:tab/><w:t>b</w:t><w:br/><w:t>c</w:t></w:r></w:p>"
        + "<w:p><w:r><w:drawing/></w:r></w:p>"
    )
    numbering = (
        f'<w:numbering {W}><w:abstractNum w:abstractNumId="3">'
        '<w:lvl w:ilvl="0"><w:start w:val="9"/><w:numFmt w:val="decimal"/>'
        '<w:lvlText w:val="%1."/></w:lvl>'
        '<w:lvl w:ilvl="1"><w:start w:val="1"/><w:numFmt w:val="upperLetter"/>'
        '<w:lvlText w:val="%2)"/></w:lvl></w:abstractNum>'
        '<w:num w:numId="7"><w:abstractNumId w:val="3"/></w:num></w:numbering>'
    )
    notes = f"<w:footnotes {W}><w:footnote>{paragraph('A note.')}</w:footnote></w:footnotes>"
    file = word(body, {"word/numbering.xml": numbering, "word/footnotes.xml": notes})
    found = opened(file)
    assert found.format == "WORD"
    assert found.pages[0].text.split("\n") == [
        "READING PASSAGE 1",
        "9. Why do people go?",
        "A) money",
        "B) holidays",
        "10. What is odd?",
        "A) nothing",
        "1 | A",
        "a\tb",
        "c",
        "[Image]",
        "A note.",
    ]
    assert found.pages[0].hidden == []


def test_word_says_what_nobody_sees() -> None:
    white = '<w:color w:val="FFFFFF"/>'
    body = (
        paragraph("Seen.")
        + paragraph("vanished", run="<w:vanish/>")
        + paragraph("not vanished", run='<w:vanish w:val="0"/>')
        + paragraph("white", run=white)
        + paragraph("tiny", run='<w:sz w:val="2"/>')
        + paragraph("by style", '<w:pStyle w:val="Ghost"/>')
        + "<w:p><w:del><w:r><w:delText>deleted</w:delText></w:r></w:del></w:p>"
        + f"<w:p><w:r><w:rPr>{white}</w:rPr><w:t>one </w:t></w:r>"
        + f"<w:r><w:rPr>{white}</w:rPr><w:t>sentence</w:t></w:r></w:p>"
    )
    styles = (
        f'<w:styles {W}><w:style w:styleId="Base"><w:rPr><w:vanish/></w:rPr></w:style>'
        '<w:style w:styleId="Ghost"><w:basedOn w:val="Base"/></w:style></w:styles>'
    )
    comments = f"<w:comments {W}><w:comment>{paragraph('a comment')}</w:comment></w:comments>"
    page = opened(word(body, {"word/styles.xml": styles, "word/comments.xml": comments})).pages[0]
    expected = ["vanished", "white", "tiny", "by style", "deleted", "one sentence", "a comment"]
    assert page.hidden == expected
    for words in [*expected, "Seen.", "not vanished"]:
        assert words in page.text


def test_text_boxes_are_read_once() -> None:
    box = f"<w:txbxContent>{paragraph('in a box')}</w:txbxContent>"
    space = 'xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006"'
    body = (
        f"<w:p><w:r><mc:AlternateContent {space}><mc:Choice><w:drawing>{box}</w:drawing>"
        f"</mc:Choice><mc:Fallback><w:pict>{box}</w:pict></mc:Fallback></mc:AlternateContent>"
        "</w:r></w:p>"
    )
    assert opened(word(body)).pages[0].text == "in a box"


@pytest.mark.parametrize("encoding", ["utf-8", "utf-16"])
def test_word_opens_no_entities(encoding: str) -> None:
    file = io.BytesIO()
    evil = (
        f'<?xml version="1.0" encoding="{encoding}"?>'
        '<!DOCTYPE x [<!ENTITY e SYSTEM "file:///etc/passwd">]>'
        f"<w:document {W}><w:body><w:p><w:r><w:t>&e;</w:t></w:r></w:p></w:body></w:document>"
    )
    with zipfile.ZipFile(file, "w") as archive:
        archive.writestr("word/document.xml", evil.encode(encoding))
    assert refusal(file.getvalue()) == "FILE_BROKEN"


def test_word_does_not_unpack_a_bomb(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(documents, "MAX_XML", 100_000)
    bomb = word(paragraph("a" * 1_000_000))
    assert len(bomb) < 5_000
    assert refusal(bomb) == "FILE_TOO_LONG"


def test_text_can_always_be_stored() -> None:
    assert documents._clean("a\x00b\x07c\ud800d\r\ne\x85") == "abc\ufffdd\ne"
    assert documents._clean("develop\ufffement") == "develop-\nment"
