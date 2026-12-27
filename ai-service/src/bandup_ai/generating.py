"""Writes one new part of a test, and solves it again without seeing the answers.

The backend asks for both, checks the part against the rules of the exam, shuffles the options and
marks every question where the two disagree. Samples for both sides: tests/contract/.
"""

import json
from collections.abc import Mapping, Sequence
from dataclasses import replace
from decimal import Decimal
from hashlib import sha256
from typing import Annotated, Any, Literal, Self
from uuid import UUID

from fastapi import APIRouter, Request
from pydantic import BaseModel, ConfigDict, Field, model_validator

from bandup_ai.api import internal_router, ok
from bandup_ai.content import Content, Passage, Untrusted, instructions, message
from bandup_ai.importing import (
    RULES,
    Exam,
    GroupContent,
    Long,
    Option,
    PartCode,
    Prompt,
    SectionContent,
    Short,
)
from bandup_ai.ledger import Ledger, Price
from bandup_ai.operations import OperationRunner, Route, Steps, UseCase, actual, worst_case
from bandup_ai.providers import LlmReply, LlmRequest
from bandup_ai.routes import FOUNDRY, TTS, ApiModel, UserRequest
from bandup_ai.writing import object_schema, text_fields

Level = Literal["B1", "B2", "C1"]
Speaker = Literal["WOMAN_1", "MAN_1", "WOMAN_2", "MAN_2"]
# Nobody has to find an answer to these, so there is nothing to solve again.
OPEN = ("WRITING", "SPEAKING")
# The backend writes a part this often before it gives up.
MAX_TRIES = 3


class _Reply(ApiModel):
    model_config = ConfigDict(validate_by_name=True)


# Writing a part

_READING = (
    "One passage of {words} words with a heading, in the style of a book, a magazine or a report,"
    " and questions that follow the order of the passage. Ask about the main idea, details, the"
    " meaning of words in context, what a pronoun stands for, and what the writer suggests."
)
_ONE_RECORDING = (
    "One recording for the whole part: put its script in the FIRST group and leave the script of"
    " every other group empty. The answers are heard in the order of the questions. "
)
# What a candidate gets in each part, in our own words. The form of the questions is in RULES.
GUIDES: Mapping[tuple[str, str], str] = {
    ("VSTEP", "LISTENING_PART_1"): "Eight groups with ONE question each. The script of each group"
    " is a short announcement, message or instruction by one speaker, of 40 to 70 words.",
    ("VSTEP", "LISTENING_PART_2"): "Three groups with FOUR questions each. The script of each group"
    " is a conversation between two people of 180 to 260 words.",
    ("VSTEP", "LISTENING_PART_3"): "Three groups with FIVE questions each. The script of each group"
    " is a talk or lecture by one speaker, of 250 to 350 words.",
    **{
        ("VSTEP", f"READING_PASSAGE_{n}"): f"{_READING.format(words='400 to 550')} One group."
        for n in range(1, 5)
    },
    ("VSTEP", "WRITING_TASK_1"): "The candidate reads part of a letter or email from somebody and"
    " answers it in at least 120 words. Give the situation, the text that was received with two or"
    " three questions in it, and who to write to.",
    ("VSTEP", "WRITING_TASK_2"): "An essay of at least 250 words on a social question: a short"
    " text that opens the topic, then the task, such as causes and effects, or both sides and an"
    " opinion.",
    ("VSTEP", "SPEAKING_PART_1"): "Two groups, each one everyday topic with three questions.",
    ("VSTEP", "SPEAKING_PART_2"): "One situation and three possible solutions. The candidate picks"
    " the best one and says why the others are worse.",
    ("VSTEP", "SPEAKING_PART_3"): "One statement to develop, a mind map with three ideas and a"
    " place for an idea of one's own, and three follow-up questions.",
    ("IELTS", "LISTENING_PART_1"): _ONE_RECORDING + "A conversation of 450 to 600 words between two"
    " people about an everyday matter, such as a booking. Mostly notes or a form to complete.",
    ("IELTS", "LISTENING_PART_2"): _ONE_RECORDING + "A talk of 450 to 600 words by one speaker"
    " about an everyday matter, such as a tour of a building. One to three groups.",
    ("IELTS", "LISTENING_PART_3"): _ONE_RECORDING + "A discussion of 500 to 650 words between two"
    " to four people about studying. One to three groups.",
    ("IELTS", "LISTENING_PART_4"): _ONE_RECORDING + "A lecture of 550 to 700 words by one speaker"
    " on an academic subject. Mostly notes to complete.",
    **{
        ("IELTS", f"READING_PASSAGE_{n}"): "One academic passage of 700 to 900 words with a"
        " heading, for educated readers who are no experts. Two or three groups with different"
        " kinds of questions."
        for n in range(1, 4)
    },
    ("IELTS", "WRITING_TASK_1"): "The data of a chart, given as a Markdown table with four to seven"
    " rows, because there is no picture. The candidate sums it up in at least 150 words.",
    ("IELTS", "WRITING_TASK_2"): "An essay question of one or two sentences on a general topic,"
    " with the task, such as to what extent the candidate agrees.",
    ("IELTS", "SPEAKING_PART_1"): "One to three everyday topics.",
    ("IELTS", "SPEAKING_PART_2"): 'A cue card: "Describe ...", then "You should say:" and four'
    " points.",
    ("IELTS", "SPEAKING_PART_3"): "Abstract questions about society that go deeper into the topic.",
}


class PartBrief(ApiModel):
    exam_code: Exam
    part: PartCode
    question_types: Annotated[list[str], Field(min_length=1, max_length=30)]
    min_questions: Annotated[int, Field(ge=1, le=40)]
    max_questions: Annotated[int, Field(ge=1, le=40)]
    level: Level
    topic: Annotated[str, Field(min_length=1, max_length=200)]
    # Published tests of the same part, to learn how hard they are.
    samples: Annotated[
        list[Annotated[str, Field(min_length=1, max_length=40_000)]], Field(max_length=2)
    ]
    # Codes of the backend: what was wrong with the last try.
    problems: Annotated[
        list[Annotated[str, Field(pattern=r"^[A-Za-z0-9_.\[\] ]{1,120}$")]], Field(max_length=20)
    ] = []

    @model_validator(mode="after")
    def _known(self) -> Self:
        if not set(self.question_types) <= RULES.keys():
            raise ValueError("unknown kind of question")
        if (self.exam_code, self.part) not in GUIDES:
            raise ValueError("unknown part")
        return self

    @property
    def skill(self) -> str:
        return self.part.split("_")[0]


class Explanation(_Reply):
    vi: Long
    en: Long


class WrittenQuestion(_Reply):
    number: Annotated[int, Field(ge=1, le=200)]
    prompt: Prompt
    answers: Annotated[list[Short], Field(max_length=20)]
    # Options are named [[A]], so that shuffling can rename them.
    explanation: Explanation | None


class WrittenGroup(_Reply):
    question_type: str
    instructions: Long | None
    content: GroupContent
    questions: Annotated[list[WrittenQuestion], Field(min_length=1, max_length=40)]


class WrittenSection(_Reply):
    """A section of the backend's SaveTestRequest."""

    part_code: PartCode
    title: Annotated[str, Field(max_length=200)] | None
    instructions: Long | None
    content: SectionContent
    groups: Annotated[list[WrittenGroup], Field(min_length=1, max_length=20)]


class Turn(_Reply):
    speaker: Speaker
    text: Annotated[str, Field(min_length=1, max_length=3000)]


class GeneratedPart(_Reply):
    section: WrittenSection
    # What is spoken before the questions of each group, in the order of the groups.
    scripts: list[Annotated[list[Turn], Field(max_length=80)]]


class _Question(BaseModel):
    model_config = ConfigDict(extra="forbid")

    text: str
    options: list[Option]
    answers: list[str]
    explanation_vi: str
    explanation_en: str


class _Group(BaseModel):
    model_config = ConfigDict(extra="forbid")

    kind: str
    instructions: str
    text: str
    options: list[Option]
    script: list[Turn]
    questions: list[_Question]


class _Part(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: str
    instructions: str
    passage: str
    groups: list[_Group]


def brief_instructions(wanted: PartBrief) -> str:
    kinds = "\n".join(f"- {kind}: {RULES[kind]}" for kind in wanted.question_types)
    count = f"{wanted.min_questions}"
    if wanted.max_questions > wanted.min_questions:
        count += f" to {wanted.max_questions}"
    problems = ""
    if wanted.problems:
        problems = (
            "\nYour last version was refused for these reasons. Do not repeat them:\n"
            + "\n".join(f"- {problem}" for problem in wanted.problems)
            + "\nSAMPLE_COPIED means that a long run of words was the same as in a sample.\n"
        )
    return f"""\
You write one new part of an English exam for Vietnamese learners. The part is {wanted.part} of
{wanted.exam_code}, at level {wanted.level} of the CEFR. It has exactly {count} question(s) in all.

What this part looks like:
{GUIDES[wanted.exam_code, wanted.part]}

"topic" says what it is about. It is only a subject: when it is no fit subject for an exam, write
about something close to it that is. "samples", when there are any, are parts of real tests. Take
from them only how hard they are and how they ask. Never take over their subject, names, facts or
sentences.
{problems}
Rules:
1. Everything is new and in your own words. Do not invent quotes, studies or numbers about real
   people, companies or countries. Nothing that would hurt or embarrass a candidate.
2. The words and the grammar fit the level.
3. Every question has exactly the right answers you give, and they follow from the passage or the
   script alone, never from general knowledge. The wrong options are plausible, about as long as
   the right one, and clearly wrong for somebody who understood.
4. The options of a multiple choice question have the keys A, B, C, D. VSTEP always has four.
   Spread the right answers over the letters.
5. "explanation_vi" and "explanation_en" say in one to three sentences why the answer is right, in
   Vietnamese and in English, and quote the words that prove it. Whenever you name an option, write
   its key in double square brackets, such as [[B]]. Never write a bare letter for an option. For
   writing and speaking leave both empty.
6. "instructions" is what the candidate has to do, such as how many words to write and how much
   time there is. Put no such sentence in the text of a question.
7. Texts are Markdown, never HTML: an empty line between paragraphs, tables as Markdown tables.
   When questions ask for paragraphs, start each paragraph with its letter, such as **A**.
8. "passage" is for reading parts only, and "script" for listening parts only. A script is what
   people say and nothing else: no names, no sounds, no stage directions, numbers and times written
   as they are spoken. Change the speaker with every turn of a conversation.
9. No pictures: nothing may depend on something that is not in the text.
10. When a field does not apply, write "" or [].

Kinds of questions this part can have:
{kinds}
"""


def brief_schema(kinds: Sequence[str]) -> dict[str, Any]:
    text = {"type": "string"}
    options = {"type": "array", "items": text_fields("key", "text")}
    question = object_schema(
        text=text,
        options=options,
        answers={"type": "array", "items": text},
        explanation_vi=text,
        explanation_en=text,
    )
    turn = object_schema(
        speaker={"type": "string", "enum": ["WOMAN_1", "MAN_1", "WOMAN_2", "MAN_2"]}, text=text
    )
    group = object_schema(
        kind={"type": "string", "enum": list(kinds)},
        instructions=text,
        text=text,
        options=options,
        script={"type": "array", "items": turn},
        questions={"type": "array", "items": question},
    )
    return object_schema(
        title=text, instructions=text, passage=text, groups={"type": "array", "items": group}
    )


def read_written(wanted: PartBrief, reply: str) -> GeneratedPart:
    part = _Part.model_validate_json(reply)
    if any(group.kind not in wanted.question_types for group in part.groups):
        raise ValueError("another kind of question than asked")
    heard = wanted.skill == "LISTENING"
    if heard and not (part.groups and part.groups[0].script):
        raise ValueError("nothing to listen to")
    groups = []
    number = 1
    for group in part.groups:
        questions = []
        for question in group.questions:
            open_ended = wanted.skill in OPEN
            questions.append(
                WrittenQuestion(
                    number=number,
                    prompt=Prompt(text=question.text, options=question.options),
                    answers=[] if open_ended else question.answers,
                    explanation=None
                    if open_ended
                    else Explanation(vi=question.explanation_vi, en=question.explanation_en),
                )
            )
            # A question with two answers takes two numbers.
            several = group.kind == "MULTI_RESPONSE"
            number += max(1, len(question.answers)) if several else 1
        groups.append(
            WrittenGroup(
                question_type=group.kind,
                instructions=group.instructions or None,
                content=GroupContent(
                    text=group.text or None, options=group.options, transcript=None
                ),
                questions=questions,
            )
        )
    return GeneratedPart(
        section=WrittenSection(
            part_code=wanted.part,
            title=" ".join(part.title.split())[:200] or None,
            instructions=part.instructions or None,
            content=SectionContent(
                passage=(part.passage or None) if wanted.skill == "READING" else None,
                transcript=None,
            ),
            groups=groups,
        ),
        scripts=[group.script if heard else [] for group in part.groups],
    )


def _material(wanted: PartBrief) -> Content:
    content: dict[str, Untrusted] = {"topic": Untrusted(wanted.topic)}
    if wanted.samples:
        content["samples"] = Untrusted(dict(enumerate(wanted.samples, 1)))
    return content


async def _write(steps: Steps, payload: PartBrief) -> GeneratedPart:
    return await steps.llm(
        "write",
        brief_instructions(payload),
        _material(payload),
        lambda reply: read_written(payload, reply),
        brief_schema(payload.question_types),
        _example_part(payload, steps.request_id),
    )


GENERATED_PART = UseCase(
    feature="test-generation-part",
    deadline=260,
    routes={"write": Route({FOUNDRY: 240}, 20_000, "medium")},
    run=_write,
)


# Solving it again


class OpenQuestion(ApiModel):
    number: Annotated[int, Field(ge=1, le=200)]
    text: Long
    options: Annotated[list[Option], Field(max_length=12)]


class OpenGroup(ApiModel):
    question_type: str
    instructions: Long | None
    text: Long | None
    options: Annotated[list[Option], Field(max_length=12)]
    questions: Annotated[list[OpenQuestion], Field(min_length=1, max_length=40)]


class PartToSolve(ApiModel):
    """There is no field for an answer or an explanation, so none can get here."""

    exam_code: Exam
    part: PartCode
    # What a candidate reads, or hears.
    passage: Annotated[str, Field(min_length=1, max_length=50_000)]
    groups: Annotated[list[OpenGroup], Field(min_length=1, max_length=20)]


class Solution(_Reply):
    number: int
    answers: list[Short]
    # Other options that are right too.
    others: list[Short]
    # Word for word from the passage. None when it is not there.
    quote: str | None


class PartSolutions(_Reply):
    # One for each question, in the order asked.
    solutions: list[Solution]


class _Solution(BaseModel):
    model_config = ConfigDict(extra="forbid")

    number: int
    quote: str
    answers: list[str]
    others: list[str]


class _Solutions(BaseModel):
    model_config = ConfigDict(extra="forbid")

    solutions: list[_Solution]


SOLVE_INSTRUCTIONS = """\
You check a new English exam by solving it. You are a careful expert, and you do not know the key.

"passage" is what the candidate reads or hears. "questions" is a JSON text with the groups of
questions. Answer every question from the passage alone, never from general knowledge.

For each question give:
- "number": its number.
- "quote": the one sentence of the passage that proves your answer, copied word for word. Write ""
  when no sentence proves it, or when the answer is NOT_GIVEN.
- "answers": the key of the right option, all right keys when it asks for several, or for a gap the
  words that belong there. For TRUE_FALSE_NOT_GIVEN one of TRUE, FALSE, NOT_GIVEN, and for
  YES_NO_NOT_GIVEN one of YES, NO, NOT_GIVEN. Write [] when no option is right.
- "others": keys of further options that a careful reader could defend as right too. Usually [].
"""


def solve_schema() -> dict[str, Any]:
    texts = {"type": "array", "items": {"type": "string"}}
    solution = object_schema(
        number={"type": "integer"}, quote={"type": "string"}, answers=texts, others=texts
    )
    return object_schema(solutions={"type": "array", "items": solution})


def read_solutions(wanted: PartToSolve, reply: str) -> PartSolutions:
    found = {one.number: one for one in _Solutions.model_validate_json(reply).solutions}
    passage = Passage(wanted.passage)
    solutions = []
    for group in wanted.groups:
        for question in group.questions:
            one = found.get(question.number)
            solutions.append(
                Solution(
                    number=question.number,
                    answers=one.answers if one else [],
                    others=[o for o in one.others if o not in one.answers] if one else [],
                    quote=passage.find(one.quote) if one else None,
                )
            )
    return PartSolutions(solutions=solutions)


def _questions(wanted: PartToSolve) -> str:
    groups = [group.model_dump(mode="json", by_alias=True) for group in wanted.groups]
    return json.dumps(groups, ensure_ascii=False)


async def _solve(steps: Steps, payload: PartToSolve) -> PartSolutions:
    return await steps.llm(
        "solve",
        SOLVE_INSTRUCTIONS,
        {"passage": Untrusted(payload.passage), "questions": Untrusted(_questions(payload))},
        lambda reply: read_solutions(payload, reply),
        solve_schema(),
        _example_solutions(payload),
    )


PART_SOLUTION = UseCase(
    feature="test-generation-solution",
    deadline=200,
    routes={"solve": Route({FOUNDRY: 180}, 12_000, "medium")},
    run=_solve,
)


# The same work under another name: the backend gives packages a budget of their own.
PART_CHECK = replace(PART_SOLUTION, feature="test-intake-solution")


# What it will cost

# Guesses, reasoning included. shortcut: nobody measured them yet, correct them after the first
# real run of tests/live_generation.py.
WRITTEN_TOKENS = {"READING": 9000, "LISTENING": 9000, "WRITING": 2500, "SPEAKING": 2500}
SOLVED_TOKENS = 5000
SPOKEN_CHARACTERS = 6000
# The backend refuses a longer script.
MAX_SPOKEN_CHARACTERS = 12_000
CHARACTERS_PER_TOKEN = 4


class Estimate(_Reply):
    # USD. When the first version is good, and when every try is needed and as long as allowed.
    expected: Decimal
    most: Decimal


def _llm_costs(price: Price, request: LlmRequest, output: int) -> tuple[Decimal, Decimal]:
    size = len(request.system + request.user + json.dumps(request.schema))
    reply = LlmReply("", size // CHARACTERS_PER_TOKEN, output)
    expected = actual(price, reply) or Decimal(0)
    return expected, worst_case(price, request)


def estimate(wanted: PartBrief, prices: Mapping[str, Price]) -> Estimate:
    price = prices[FOUNDRY]
    material = _material(wanted)
    write = GENERATED_PART.routes["write"]
    request = LlmRequest(
        instructions(brief_instructions(wanted), material),
        message(material),
        write.max_output_tokens,
        brief_schema(wanted.question_types),
    )
    expected, most = _llm_costs(price, request, WRITTEN_TOKENS[wanted.skill])
    most *= MAX_TRIES
    if wanted.skill not in OPEN:
        solve = PART_SOLUTION.routes["solve"]
        # What was written is what has to be read again.
        text = "x" * WRITTEN_TOKENS[wanted.skill] * CHARACTERS_PER_TOKEN
        again = LlmRequest(SOLVE_INSTRUCTIONS, text, solve.max_output_tokens, solve_schema())
        once, limit = _llm_costs(price, again, SOLVED_TOKENS)
        expected, most = expected + once, most + limit
    if wanted.skill == "LISTENING":
        voices = prices[TTS].input_per_million / 1_000_000
        expected, most = (
            expected + SPOKEN_CHARACTERS * voices,
            most + MAX_SPOKEN_CHARACTERS * voices,
        )
    return Estimate(expected=expected, most=most)


class PartSizes(ApiModel):
    # Bytes of what "part-checks" gets for each part, as JSON. The text itself is not needed.
    sizes: Annotated[
        list[Annotated[int, Field(ge=1, le=1_000_000)]], Field(min_length=1, max_length=4000)
    ]


class PartCosts(_Reply):
    # USD, in the order asked.
    parts: list[Estimate]


def estimate_checks(wanted: PartSizes, price: Price) -> PartCosts:
    solve = PART_CHECK.routes["solve"]

    def cost(size: int) -> Estimate:
        request = LlmRequest(
            SOLVE_INSTRUCTIONS, "x" * size, solve.max_output_tokens, solve_schema()
        )
        expected, most = _llm_costs(price, request, SOLVED_TOKENS)
        return Estimate(expected=expected, most=most)

    return PartCosts(parts=[cost(size) for size in wanted.sizes])


# What the fake provider answers: a part that passes every rule, so that the whole way from the
# form to a published test can be tried for free. The right answer always comes first, as real
# models like to do, and the numbers differ with every request.

_HEARD = {"LISTENING_PART_1": (8, 1), "LISTENING_PART_2": (3, 4), "LISTENING_PART_3": (3, 5)}


def _found(request: UUID, day: int) -> int:
    """Unique in its part."""
    return day * 1000 + int(sha256(f"{request}{day}".encode()).hexdigest()[:4], 16) % 990


def _sentence(request: UUID, day: int) -> str:
    return f"On day {day}, the visitors counted {_found(request, day)} birds near the lake."


def _example_question(request: UUID, day: int) -> dict[str, Any]:
    right = _found(request, day)
    options = [{"key": key, "text": f"{right + more} birds"} for more, key in enumerate("ABCD")]
    quote = _sentence(request, day)
    return {
        "text": f"What did the visitors count on day {day}?",
        "options": options,
        "answers": ["A"],
        "explanation_vi": f"Chọn [[A]] vì bài viết: “{quote}”",
        "explanation_en": f"[[A]] is right, because the text says: “{quote}”",
    }


def _example_open(kind: str, request: UUID, number: int) -> dict[str, Any]:
    note = f"Example {_found(request, number)}"
    text = {
        "WRITING_TASK1_ACADEMIC": f"The table shows visitors to a museum. {note}.\n\n"
        f"| Year | Visitors |\n|---|---|\n| 1 | {_found(request, 1)} |\n"
        f"| 2 | {_found(request, 2)} |",
        "SPEAKING_PART2": f"Describe a place you like. {note}.\n\nYou should say:\n\n"
        "- where it is\n- what it looks like\n- who goes there\n- why you like it",
        "SPEAKING_SOLUTION": f"Your class wants to do something together. {note}.",
        "SPEAKING_TOPIC": f"Walking is good for a town. {note}.\n\n- Health\n- Clean air\n- Money\n"
        "- Your own idea\n\n1. Who walks most?\n2. What stops people?\n3. What can a town do?",
    }.get(kind, f"{note}: what do you think about quiet places in a town, and why?")
    options = []
    if kind == "SPEAKING_SOLUTION":
        options = [
            {"key": key, "text": text}
            for key, text in zip("ABC", ("a picnic", "a film", "a walk"), strict=True)
        ]
    return {
        "text": text,
        "options": options,
        "answers": [],
        "explanation_vi": "",
        "explanation_en": "",
    }


def _example_part(wanted: PartBrief, request: UUID) -> str:
    kinds, count = wanted.question_types, wanted.min_questions
    heard = wanted.skill == "LISTENING"
    if wanted.skill in OPEN:
        kind = kinds[0]
        groups, each = (2, count // 2) if kind == "SPEAKING_INTERACTION" else (1, count)
        questions = [_example_open(kind, request, n + 1) for n in range(groups * each)]
    else:
        kind = "MCQ_SINGLE"
        groups, each = _HEARD[wanted.part] if heard and wanted.exam_code == "VSTEP" else (1, count)
        questions = [_example_question(request, n + 1) for n in range(groups * each)]

    def script(group: int) -> list[dict[str, str]]:
        days = range(group * each + 1, (group + 1) * each + 1)
        speakers = ["WOMAN_1"] if each == 1 else ["WOMAN_1", "MAN_1"]
        return [
            {"speaker": speakers[n % len(speakers)], "text": _sentence(request, day)}
            for n, day in enumerate(days)
        ]

    return json.dumps(
        {
            "title": f"An example about birds {_found(request, 1)}",
            "instructions": "This part comes from the free provider.",
            "passage": ""
            if wanted.skill != "READING"
            else "\n\n".join(_sentence(request, n + 1) for n in range(len(questions))),
            "groups": [
                {
                    "kind": kind,
                    "instructions": "",
                    "text": f"Topic {group + 1}" if wanted.skill == "SPEAKING" else "",
                    "options": [],
                    "script": script(group) if heard else [],
                    "questions": questions[group * each : (group + 1) * each],
                }
                for group in range(groups)
            ],
        }
    )


def _example_solutions(wanted: PartToSolve) -> str:
    """Finds the option that stands in the passage. The last one gets a doubt, to have a mark."""
    sentences = Passage(wanted.passage).segments().values()
    solutions: list[dict[str, Any]] = []
    for group in wanted.groups:
        for question in group.questions:
            quote, key = next(
                (
                    (sentence, option.key)
                    for sentence in sentences
                    for option in question.options
                    if option.text and option.text in sentence
                ),
                ("", ""),
            )
            solutions.append(
                {
                    "number": question.number,
                    "quote": quote,
                    "answers": [key] if key else [],
                    "others": [],
                }
            )
    last = solutions[-1]
    options = wanted.groups[-1].questions[-1].options
    last["others"] = [option.key for option in options if option.key not in last["answers"]][:1]
    return json.dumps({"solutions": solutions})


class BriefRequest(UserRequest):
    input: PartBrief


class SolveRequest(UserRequest):
    input: PartToSolve


class SizesRequest(UserRequest):
    input: PartSizes


def _priced(request: UUID, result: BaseModel) -> dict[str, Any]:
    return ok(
        {
            "requestId": str(request),
            "provider": "bandup",
            "model": "prices",
            "result": result.model_dump(mode="json", by_alias=True),
        }
    )


def generating_router() -> APIRouter:
    router = internal_router()

    @router.post("/generation-estimates")
    async def costs(request: Request, body: BriefRequest) -> dict[str, Any]:
        """Free, so it is neither in the ledger nor stored."""
        ledger: Ledger = request.app.state.ledger
        found = estimate(body.input, await ledger.prices([FOUNDRY, TTS]))
        return _priced(body.request_id, found)

    @router.post("/generated-parts")
    async def write(request: Request, body: BriefRequest) -> dict[str, Any]:
        runner: OperationRunner = request.app.state.runner
        answer = await runner.run(GENERATED_PART, body.request_id, body.user_id, body.input)
        return ok({"requestId": str(body.request_id), **answer})

    @router.post("/part-solutions")
    async def solve(request: Request, body: SolveRequest) -> dict[str, Any]:
        runner: OperationRunner = request.app.state.runner
        answer = await runner.run(PART_SOLUTION, body.request_id, body.user_id, body.input)
        return ok({"requestId": str(body.request_id), **answer})

    @router.post("/part-check-estimates")
    async def check_costs(request: Request, body: SizesRequest) -> dict[str, Any]:
        """Free as well."""
        ledger: Ledger = request.app.state.ledger
        prices = await ledger.prices([FOUNDRY])
        return _priced(body.request_id, estimate_checks(body.input, prices[FOUNDRY]))

    @router.post("/part-checks")
    async def check(request: Request, body: SolveRequest) -> dict[str, Any]:
        runner: OperationRunner = request.app.state.runner
        answer = await runner.run(PART_CHECK, body.request_id, body.user_id, body.input)
        return ok({"requestId": str(body.request_id), **answer})

    return router
