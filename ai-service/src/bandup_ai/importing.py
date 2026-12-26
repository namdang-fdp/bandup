"""Turns the files of a test into a draft: text, then an outline, then one part after another.

The backend calls these one by one and puts the test together. It also compares every word with the
text of the file, so nothing here says how sure it is. Samples for both sides: tests/contract/.
"""

import json
import logging
import re
from collections.abc import Mapping, Sequence
from typing import Annotated, Any, Literal, Self

from fastapi import APIRouter, Request
from pydantic import BaseModel, ConfigDict, Field, model_validator

from bandup_ai.api import ApiError, internal_router, ok
from bandup_ai.clips import check_link
from bandup_ai.content import Untrusted
from bandup_ai.listening import MediaUrl
from bandup_ai.media import MediaStore
from bandup_ai.operations import RETRY_AFTER, OperationRunner, Route, Steps, UseCase
from bandup_ai.providers import ProviderRejected, ProviderUnavailable
from bandup_ai.routes import FOUNDRY, ApiModel, UserRequest
from bandup_ai.writing import object_schema, text_fields

log = logging.getLogger(__name__)

Exam = Literal["IELTS", "VSTEP"]
PartCode = Annotated[
    str, Field(pattern=r"^(LISTENING|READING|WRITING|SPEAKING)_[A-Z0-9_]{1,40}$", max_length=60)
]
# The limits of a test in the backend. A longer text could not be saved.
Long = Annotated[str, Field(max_length=50_000)]
Short = Annotated[str, Field(max_length=1000)]


class _Reply(ApiModel):
    model_config = ConfigDict(validate_by_name=True)


# Files to text


class DocumentInput(ApiModel):
    media_url: MediaUrl
    from_page: Annotated[int, Field(ge=1, le=10_000)] = 1
    # None reads to the end.
    to_page: Annotated[int, Field(ge=1, le=10_000)] | None = None


class DocumentPage(_Reply):
    number: int
    text: str
    # What a person does not see in the file. It is part of the text too.
    hidden: list[str]
    # Without letters of its own: read its picture instead.
    scan: bool


class DocumentReading(_Reply):
    format: Literal["PDF", "WORD", "IMAGE"]
    page_count: int
    pages: list[DocumentPage]


# Pictures to text


class PageInput(ApiModel):
    media_url: MediaUrl
    # 1 for a photo.
    page: Annotated[int, Field(ge=1, le=10_000)] = 1


class PageText(_Reply):
    # Empty when nothing is written on the page.
    text: Annotated[str, Field(max_length=40_000)]


PAGE_INSTRUCTIONS = """\
You type up a page of an English exam from a picture of it. You are a typist here, not an author.
Answer with the text of the page and nothing else: no introduction, no comment, no JSON.

Rules:
1. Copy every printed word exactly as it is, in the language it is in. Do not correct, translate,
   shorten or improve anything, not even a mistake, and never answer a question.
2. Follow the order in which a person reads: finish one column before the next one, and the left
   page before the right one. Keep numbers and letters in front of questions, options and
   paragraphs. Join the lines of a paragraph, and put an empty line between paragraphs.
3. Write each row of a table on its own line, with " | " between the cells.
4. Where a picture, chart, map or diagram stands, write [Image: what it shows, in a few words],
   then the words printed in it.
5. Write [unreadable] for each place you cannot read for sure. Never guess a word.
6. Leave out what somebody wrote on the printed page by hand, such as notes, ticks and circles.
   Copy handwriting only when the page is not printed at all.
7. When there is no text on the page, write only [blank].
"""


def read_page(reply: str) -> PageText:
    text = reply.strip()
    # Without any text a reply would look like a refusal.
    return PageText(text="" if text == "[blank]" else text)


async def _page(steps: Steps, payload: PageInput) -> PageText:
    picture = await steps.picture(payload.media_url, payload.page)
    return await steps.llm(
        "transcribe",
        PAGE_INSTRUCTIONS,
        {"page": picture},
        read_page,
        example=_example_page(payload.page),
    )


TEST_PAGE = UseCase(
    feature="test-import-page",
    # Waiting for the turn to open the file is part of it.
    deadline=170,
    routes={"transcribe": Route({FOUNDRY: 100}, 10_000, "low")},
    run=_page,
)


# Where is what


class OutlineInput(ApiModel):
    exam_code: Exam
    # The parts this exam has, in the order of the paper.
    parts: Annotated[list[PartCode], Field(min_length=1, max_length=20)]
    # Line 1 first. Every number in the outline is a place in this list.
    lines: Annotated[list[Annotated[str, Field(max_length=130_000)]], Field(min_length=1)]
    # The first line that comes from a file with answers only.
    answers_from: Annotated[int, Field(ge=1)] | None = None

    @model_validator(mode="after")
    def _has_words(self) -> Self:
        if sum(map(len, self.lines)) > 130_000 or len(self.lines) > 20_000:
            raise ValueError("too long")
        return self


class Lines(_Reply):
    model_config = ConfigDict(validate_by_name=True)

    # "from" is a word of Python.
    first: Annotated[int, Field(alias="from", ge=1)]
    last: Annotated[int, Field(alias="to", ge=1)]

    @model_validator(mode="after")
    def _forward(self) -> Self:
        if self.first > self.last:
            raise ValueError("ends before it starts")
        return self


Places = Annotated[list[Lines], Field(max_length=30)]


class OutlinePart(_Reply):
    part: PartCode
    text: Annotated[Places, Field(min_length=1)]
    # Empty when the file has none.
    answers: Places


class Outline(_Reply):
    # Empty when there is no part of a test in the file.
    parts: Annotated[list[OutlinePart], Field(max_length=20)]


def outline_instructions(exam: Exam) -> str:
    return f"""\
You find the parts of an English exam in the text of its files, so that each part can be copied
later. The exam is {exam}. You only say where things are. Never answer, repeat or change anything.

"test" is an object of numbered lines, page after page. "answer_files", when it is there, goes on
with the numbers and comes from files that hold answers.

For every part of the exam that is really there, give:
- "part": its code. READING_PASSAGE_2 is the second reading passage of the test, LISTENING_PART_3
  the third part of the listening paper, WRITING_TASK_1 the first writing task, and so on. A single
  text whose place in the test is not printed is number 1.
- "text": the ranges of lines with everything a candidate sees of that part: heading, instructions,
  passage, questions, options. Add the printed transcript of a listening part, wherever it stands.
  Use several ranges when other things stand between them, and leave out page headers.
- "answers": the ranges of lines with the correct answers to the questions of that part. They often
  stand at the end or in "answer_files", in a table for the whole paper: then give that table to
  each of its parts. Explanations of the answers belong here too. Use [] when there are none.
  Options and example answers are not answers.

Rules:
- Every line of a part is in one of its ranges. When in doubt, take a few lines more.
- When the files hold more than one test, take the first one only.
- "parts" is [] when nothing here is a part of an English exam.
"""


def outline_schema(parts: Sequence[str]) -> dict[str, Any]:
    number = {"type": "integer"}
    places = {"type": "array", "items": object_schema(**{"from": number, "to": number})}
    part = object_schema(part={"type": "string", "enum": list(parts)}, text=places, answers=places)
    return object_schema(parts={"type": "array", "items": part})


def read_outline(wanted: OutlineInput, reply: str) -> Outline:
    found: dict[str, OutlinePart] = {}
    count = len(wanted.lines)
    for part in Outline.model_validate_json(reply).parts:
        if part.part not in wanted.parts:
            raise ValueError("another part than asked")
        kept = OutlinePart(
            part=part.part, text=_inside(part.text, count), answers=_inside(part.answers, count)
        )
        found.setdefault(part.part, kept)
    return Outline(parts=[found[code] for code in wanted.parts if code in found])


def _inside(places: list[Lines], count: int) -> list[Lines]:
    return [Lines(first=p.first, last=min(p.last, count)) for p in places if p.first <= count]


def _numbered(lines: Sequence[str], start: int) -> Untrusted:
    return Untrusted({n: line for n, line in enumerate(lines, start) if line.strip()})


async def _outline(steps: Steps, payload: OutlineInput) -> Outline:
    lines, cut = payload.lines, (payload.answers_from or len(payload.lines) + 1) - 1
    content = {"test": _numbered(lines[:cut], 1)}
    if lines[cut:]:
        content["answer_files"] = _numbered(lines[cut:], cut + 1)
    return await steps.llm(
        "outline",
        outline_instructions(payload.exam_code),
        content,
        lambda reply: read_outline(payload, reply),
        outline_schema(payload.parts),
        _example_outline(payload),
    )


TEST_OUTLINE = UseCase(
    feature="test-import-outline",
    deadline=200,
    routes={"outline": Route({FOUNDRY: 180}, 10_000, "medium")},
    run=_outline,
)

# One part, word for word

RULES: Mapping[str, str] = {
    "MCQ_SINGLE": "multiple choice with one right answer. Each question has its own options, with"
    " the printed letters as key. answers holds one letter.",
    "MULTI_RESPONSE": 'multiple choice with several right answers ("Choose TWO letters").'
    ' "Questions 21 and 22, choose TWO" is ONE question with number 21 and two letters in answers;'
    " the next question has number 23.",
    "TRUE_FALSE_NOT_GIVEN": "the statement goes in the text of the question. No options. answers"
    ' holds exactly one of "TRUE", "FALSE", "NOT_GIVEN".',
    "YES_NO_NOT_GIVEN": "the statement goes in the text of the question. No options. answers holds"
    ' exactly one of "YES", "NO", "NOT_GIVEN".',
    "MATCHING_HEADINGS": "the list of headings goes once in the options of the group, with its"
    ' numerals (i, ii, iii) as key. Each question is one paragraph, such as "Paragraph A". answers'
    " holds one numeral.",
    "MATCHING_INFORMATION": "which paragraph contains it. The letters of the paragraphs go once in"
    " the options of the group, with an empty text. answers holds one letter.",
    "MATCHING_FEATURES": "matching with a list of people, places or things. The list goes once in"
    " the options of the group. answers holds one letter.",
    "MATCHING_SENTENCE_ENDINGS": "the first half of the sentence is the text of the question. The"
    " endings go once in the options of the group. answers holds one letter.",
    "SENTENCE_COMPLETION": "one sentence for each question, with the gap written as ______. answers"
    " lists every accepted spelling.",
    "COMPLETION": "gaps in notes, a table, a form, a flow chart or a summary. Each question holds"
    " the line or sentence with its own gap, written as ______. The heading, and text without a"
    " gap, goes in the text of the group. answers lists every accepted spelling. If the words come"
    " from a box, put the box in the options of the group and the letter in answers.",
    "SHORT_ANSWER": "a question answered in a few words. answers lists every accepted spelling.",
    "DIAGRAM_LABELING": "labels on a map, plan or diagram. Put the picture note in the text of the"
    ' group. Each question is one label, such as "Label 11" or the name to find. answers lists'
    " every accepted spelling. If the answers are letters, put the letters in the options of the"
    " group.",
    "WRITING_TASK1_ACADEMIC": "the whole task is the text of ONE question, with a picture note"
    " where the chart stands. answers stays empty.",
    "WRITING_TASK1_GENERAL": "the whole task is the text of ONE question, with its bullet points."
    " answers stays empty.",
    "WRITING_TASK2": "the whole task is the text of ONE question. answers stays empty.",
    "SPEAKING_PART1": "one question of the examiner for each question. One group for each topic,"
    " with the topic in the text of the group. answers stays empty.",
    "SPEAKING_PART2": 'the whole cue card is ONE question: the topic and its "You should say"'
    " points. answers stays empty.",
    "SPEAKING_PART3": "one question of the examiner for each question. answers stays empty.",
    "WRITING_LETTER": "the whole task is the text of ONE question: the situation, the letter that"
    " was received, and what to write about. answers stays empty.",
    "WRITING_ESSAY": "the whole task is the text of ONE question. answers stays empty.",
    "SPEAKING_INTERACTION": "one question of the examiner for each question. One group for each of"
    " the two topics, with the topic in the text of the group. answers stays empty.",
    "SPEAKING_SOLUTION": "the situation is the text of ONE question. The three solutions are its"
    " options, with the keys A, B, C. answers stays empty.",
    "SPEAKING_TOPIC": "the topic is ONE question: the statement, the ideas of the mind map as a"
    " list, and the follow-up questions. answers stays empty.",
}


class PartInput(ApiModel):
    exam_code: Exam
    part: PartCode
    question_types: Annotated[list[str], Field(min_length=1, max_length=30)]
    text: Annotated[str, Field(min_length=1, max_length=130_000)]
    # Empty when the files have none.
    answers: Annotated[str, Field(max_length=130_000)] = ""

    @model_validator(mode="after")
    def _known(self) -> Self:
        if not set(self.question_types) <= RULES.keys():
            raise ValueError("unknown kind of question")
        return self


class Option(_Reply):
    key: Annotated[str, Field(min_length=1, max_length=1000)]
    text: Short


class Prompt(_Reply):
    text: Long
    options: Annotated[list[Option], Field(max_length=12)]


class Question(_Reply):
    number: Annotated[int, Field(ge=1, le=200)]
    prompt: Prompt
    answers: Annotated[list[Short], Field(max_length=20)]


class GroupContent(_Reply):
    text: Long | None
    options: Annotated[list[Option], Field(max_length=12)]
    transcript: Long | None


class Group(_Reply):
    question_type: str
    instructions: Long | None
    content: GroupContent
    questions: Annotated[list[Question], Field(max_length=40)]


class SectionContent(_Reply):
    passage: Long | None
    transcript: Long | None


class ImportedPart(_Reply):
    """A section of the backend's SaveTestRequest. Its other fields are for people to fill in."""

    part_code: PartCode
    title: Annotated[str, Field(max_length=200)] | None
    instructions: Long | None
    content: SectionContent
    groups: Annotated[list[Group], Field(max_length=20)]


class _Question(BaseModel):
    model_config = ConfigDict(extra="forbid")

    number: int
    text: str
    options: list[Option]
    answers: list[str]


class _Group(BaseModel):
    model_config = ConfigDict(extra="forbid")

    kind: str
    instructions: str
    text: str
    transcript: str
    options: list[Option]
    questions: list[_Question]


class _Part(BaseModel):
    """What the model writes. An empty text means that nothing is printed."""

    model_config = ConfigDict(extra="forbid")

    title: str
    instructions: str
    passage: str
    transcript: str
    groups: list[_Group]


def part_instructions(wanted: PartInput) -> str:
    kinds = "\n".join(f"- {kind}: {RULES[kind]}" for kind in wanted.question_types)
    return f"""\
You copy one part of an English exam into a form. You are a typist here, not an author.
The part is {wanted.part} of {wanted.exam_code}.

"text" is the text of the part as it came out of a file: lines are broken where the page ends,
columns may be mixed up and page headers may stand in between. "answers" is the place in the file
with the correct answers, often for other parts too. It is empty when the file has none.

Rules:
1. Copy every word exactly as it is in "text". Do not correct, translate, shorten or improve
   anything, not even a mistake. Only join the lines of a paragraph, put a word together that was
   cut at the end of a line, and leave out page numbers and page headers.
2. Copy every question of this part, and nothing of other parts.
3. Take answers only from "answers", by the number of the question. When it is empty, or a number
   is not in it, write []. Never work out an answer yourself and never guess.
4. Where a picture, chart, map or diagram stands or is mentioned, write [Image: what it shows, as
   far as the text says] in the nearest text. A person will add the picture later.
5. Keep [unreadable] where the text has it.
6. Texts are Markdown, never HTML: an empty line between paragraphs, **bold** for headings, tables
   as Markdown tables. Keep the letters of paragraphs, such as **A**, at the start of each one.
7. Keep the printed numbers of the questions.
8. Start a new group whenever the instructions or the kind of question change, in the order of the
   page. In a listening part also start one for each conversation or talk.
9. "passage" is for reading parts only. "transcript" is for what is spoken in a listening part, and
   only when it is printed: in the group it belongs to, or once for the whole part.
10. When nothing is printed for a field, write "" or [].

Kinds of questions this part can have:
{kinds}
"""


def part_schema(kinds: Sequence[str]) -> dict[str, Any]:
    text = {"type": "string"}
    options = {"type": "array", "items": text_fields("key", "text")}
    question = object_schema(
        number={"type": "integer"},
        text=text,
        options=options,
        answers={"type": "array", "items": text},
    )
    group = object_schema(
        kind={"type": "string", "enum": list(kinds)},
        instructions=text,
        text=text,
        transcript=text,
        options=options,
        questions={"type": "array", "items": question},
    )
    return object_schema(
        title=text,
        instructions=text,
        passage=text,
        transcript=text,
        groups={"type": "array", "items": group},
    )


def read_part(wanted: PartInput, reply: str) -> ImportedPart:
    part = _Part.model_validate_json(reply)
    if any(group.kind not in wanted.question_types for group in part.groups):
        raise ValueError("another kind of question than asked")
    return ImportedPart(
        part_code=wanted.part,
        # A long heading is not a reason to pay again.
        title=" ".join(part.title.split())[:200] or None,
        instructions=part.instructions or None,
        content=SectionContent(passage=part.passage or None, transcript=part.transcript or None),
        groups=[
            Group(
                question_type=group.kind,
                instructions=group.instructions or None,
                content=GroupContent(
                    text=group.text or None,
                    options=group.options,
                    transcript=group.transcript or None,
                ),
                questions=[
                    Question(
                        number=question.number,
                        prompt=Prompt(text=question.text, options=question.options),
                        # Without a place to take them from, they are made up.
                        answers=question.answers if wanted.answers.strip() else [],
                    )
                    for question in group.questions
                ],
            )
            for group in part.groups
        ],
    )


async def _part(steps: Steps, payload: PartInput) -> ImportedPart:
    return await steps.llm(
        "copy",
        part_instructions(payload),
        {"text": Untrusted(payload.text), "answers": Untrusted(payload.answers)},
        lambda reply: read_part(payload, reply),
        part_schema(payload.question_types),
        _example_part(payload),
    )


TEST_PART = UseCase(
    feature="test-import-part",
    deadline=260,
    routes={"copy": Route({FOUNDRY: 240}, 20_000, "low")},
    run=_part,
)


# What the fake provider answers: a simple reading of simple files, so that the whole way from a
# file to a draft can be tried for free.

_ANSWER_KEY = re.compile(r"\s*(answer key|answers|đáp án)\b", re.IGNORECASE)
_PASSAGE = re.compile(r"\s*(?:reading )?passage (\d)\b", re.IGNORECASE)


def _example_page(number: int) -> str:
    heading = "READING PASSAGE 1\n\n" if number == 1 else ""
    return (
        f"{heading}An example of page {number}, as nobody looked at the picture.\n\n"
        f"{number}. What was on page {number}?\nA. Words\nB. Pictures"
    )


def _example_outline(wanted: OutlineInput) -> str:
    lines = wanted.lines
    answers = next(
        (n for n, line in enumerate(lines, 1) if _ANSWER_KEY.match(line)), wanted.answers_from
    )
    end = min(answers or len(lines) + 1, wanted.answers_from or len(lines) + 1)
    starts: dict[str, int] = {}
    for number, line in enumerate(lines[: end - 1], 1):
        heading = _PASSAGE.match(line)
        code = heading and f"READING_PASSAGE_{heading.group(1)}"
        if code in wanted.parts:
            starts.setdefault(str(code), number)
    if not starts and any(line.strip() for line in lines[: end - 1]):
        usual = "READING_PASSAGE_1"
        starts[usual if usual in wanted.parts else wanted.parts[0]] = 1
    ends = [*list(starts.values())[1:], end]
    key = [{"from": answers, "to": len(lines)}] if answers else []
    return json.dumps(
        {
            "parts": [
                {
                    "part": code,
                    "text": [{"from": start, "to": max(start, stop - 1)}],
                    "answers": key,
                }
                for (code, start), stop in zip(starts.items(), ends, strict=True)
            ]
        }
    )


def _example_part(wanted: PartInput) -> str:
    passage: list[str] = []
    questions: list[dict[str, Any]] = []
    for line in filter(None, map(str.strip, wanted.text.splitlines())):
        question = re.match(r"(\d{1,3})[.)]\s*(.+)", line)
        option = re.match(r"([A-D])[.)]\s*(.+)", line)
        if question and 1 <= int(question.group(1)) <= 200 and len(questions) < 40:
            number = int(question.group(1))
            key = re.search(rf"\b{number}\W{{0,3}}([A-D])\b", wanted.answers)
            questions.append(
                {
                    "number": number,
                    "text": question.group(2),
                    "options": [],
                    "answers": [key.group(1)] if key else [],
                }
            )
        elif option and questions and len(questions[-1]["options"]) < 12:
            questions[-1]["options"].append({"key": option.group(1), "text": option.group(2)})
        elif not questions:
            passage.append(line)
    group = {
        "kind": wanted.question_types[0],
        "instructions": "",
        "text": "",
        "transcript": "",
        "options": [],
        "questions": questions,
    }
    return json.dumps(
        {
            "title": "",
            "instructions": "",
            "passage": "\n\n".join(passage),
            "transcript": "",
            "groups": [group] if questions else [],
        }
    )


class DocumentRequest(UserRequest):
    input: DocumentInput


class PageRequest(UserRequest):
    input: PageInput


class OutlineRequest(UserRequest):
    input: OutlineInput


class PartRequest(UserRequest):
    input: PartInput


def importing_router() -> APIRouter:
    router = internal_router()

    @router.post("/document-readings")
    async def read(request: Request, body: DocumentRequest) -> dict[str, Any]:
        """Free, so it is neither in the ledger nor stored: the same file gives the same text."""
        check_link(request, body.input.media_url)
        media: MediaStore = request.app.state.media
        wanted = body.input
        pages = (str(wanted.from_page), str(wanted.to_page or 0))
        try:
            reading = DocumentReading.model_validate(
                await media.document(wanted.media_url, "read", *pages)
            )
        except ProviderRejected as error:
            raise ApiError(422, error.code, "This file cannot be read") from None
        except ProviderUnavailable as error:
            log.warning("%s media: %s", body.request_id, error.code)
            raise ApiError(
                503, "MEDIA_UNAVAILABLE", "Storage did not answer", retry_after=RETRY_AFTER
            ) from None
        return ok(
            {
                "requestId": str(body.request_id),
                "provider": "bandup",
                "model": "documents",
                "result": reading.model_dump(mode="json", by_alias=True),
            }
        )

    @router.post("/page-transcriptions")
    async def page(request: Request, body: PageRequest) -> dict[str, Any]:
        check_link(request, body.input.media_url)
        runner: OperationRunner = request.app.state.runner
        answer = await runner.run(TEST_PAGE, body.request_id, body.user_id, body.input)
        return ok({"requestId": str(body.request_id), **answer})

    @router.post("/test-outlines")
    async def outline(request: Request, body: OutlineRequest) -> dict[str, Any]:
        runner: OperationRunner = request.app.state.runner
        answer = await runner.run(TEST_OUTLINE, body.request_id, body.user_id, body.input)
        return ok({"requestId": str(body.request_id), **answer})

    @router.post("/test-parts")
    async def part(request: Request, body: PartRequest) -> dict[str, Any]:
        runner: OperationRunner = request.app.state.runner
        answer = await runner.run(TEST_PART, body.request_id, body.user_id, body.input)
        return ok({"requestId": str(body.request_id), **answer})

    return router
