import {
    blankGroup,
    fixedKeys,
    optionsOf,
    partsOf,
    shapeOf,
    skeleton,
    topics,
    slotsOf,
    typesOf,
    type ExamCode,
    type QuestionType,
    type TestKind,
} from '@/lib/exam/exam-structure';

export type PromptChoice = {
    examCode: ExamCode;
    kind: TestKind;
    partCode: string;
};

/** How each kind of question goes into the shape. An AI that never saw BandUp reads this. */
const rules: Record<QuestionType, string> = {
    MCQ_SINGLE:
        'multiple choice with one right answer. Each question has its own "options", with the printed letters as "key". "answers" holds one letter.',
    MULTI_RESPONSE:
        'multiple choice with several right answers ("Choose TWO letters"). "Questions 21 and 22, choose TWO" is ONE question with number 21 and two letters in "answers"; the next question has number 23.',
    TRUE_FALSE_NOT_GIVEN:
        'the statement goes in "prompt.text". No options. "answers" holds exactly one of "TRUE", "FALSE", "NOT_GIVEN".',
    YES_NO_NOT_GIVEN:
        'the statement goes in "prompt.text". No options. "answers" holds exactly one of "YES", "NO", "NOT_GIVEN".',
    MATCHING_HEADINGS:
        'the list of headings goes once in the "content.options" of the group, with its numerals (i, ii, iii) as "key". Each question is one paragraph, such as "Paragraph A". "answers" holds one numeral.',
    MATCHING_INFORMATION:
        'which paragraph contains it. The letters of the paragraphs go once in the "content.options" of the group, with "key" only. "answers" holds one letter.',
    MATCHING_FEATURES:
        'matching with a list of people, places or things. The list goes once in the "content.options" of the group. "answers" holds one letter.',
    MATCHING_SENTENCE_ENDINGS:
        'the first half of the sentence goes in "prompt.text". The endings go once in the "content.options" of the group. "answers" holds one letter.',
    SENTENCE_COMPLETION:
        'one sentence for each question in "prompt.text", with the gap written as ______. "answers" lists every accepted spelling.',
    COMPLETION:
        'gaps in notes, a table, a form, a flow chart or a summary. Each question holds the line or sentence with its own gap, written as ______. The heading, and text without a gap, goes in the "content.text" of the group. "answers" lists every accepted spelling. If the words come from a box, put the box in the "content.options" of the group and the letter in "answers".',
    SHORT_ANSWER:
        'the question goes in "prompt.text". "answers" lists every accepted spelling.',
    DIAGRAM_LABELING:
        'labels on a map, plan or diagram. Put the picture note in the "content.text" of the group. Each question is one label, such as "Label 11" or the name to find. "answers" lists every accepted spelling. If the answers are letters, put the letters in the "content.options" of the group.',
    WRITING_TASK1_ACADEMIC:
        'the whole task goes in "prompt.text", with a picture note where the chart stands. "answers" stays [].',
    WRITING_TASK1_GENERAL:
        'the whole task goes in "prompt.text", with its bullet points. "answers" stays [].',
    WRITING_TASK2: 'the whole task goes in "prompt.text". "answers" stays [].',
    SPEAKING_PART1:
        'one question of the examiner for each question. One group for each topic, with the topic in the "content.text" of the group. "answers" stays [].',
    SPEAKING_PART2:
        'the whole cue card is ONE question: the topic and its "You should say" points go in "prompt.text". "answers" stays [].',
    SPEAKING_PART3:
        'one question of the examiner for each question. "answers" stays [].',
    WRITING_LETTER:
        'the whole task goes in "prompt.text": the situation, the letter that was received, and what to write about. "answers" stays [].',
    WRITING_ESSAY: 'the whole task goes in "prompt.text". "answers" stays [].',
    SPEAKING_INTERACTION:
        'one question of the examiner for each question. One group for each of the two topics, with the topic in the "content.text" of the group. "answers" stays [].',
    SPEAKING_SOLUTION:
        'the situation is ONE question in "prompt.text". The three solutions are its "options", with the keys A, B, C. "answers" stays [].',
    SPEAKING_TOPIC:
        'the topic is ONE question: the statement, the ideas of the mind map as a list, and the follow-up questions all go in "prompt.text". "answers" stays [].',
};

const opening =
    'Copy one part of an English exam into JSON. You are a typist here, not an author.';
/** The last line. What a chat was copied with ends here, and the answer starts. */
export const promptEnd =
    'The pages to copy are attached to this message or follow below.';

const answerOf = (type: QuestionType) =>
    ({
        ONE: [fixedKeys(type).length ? '<TRUE or YES…>' : '<key>'],
        MANY: ['<key>', '<key>'],
        TEXT: ['<answer>', '<another accepted spelling>'],
        OPEN: [],
    })[shapeOf(type)];

function example(type: QuestionType, number: number) {
    const [question] = blankGroup(type, 1, number).questions!;
    const options = question.prompt.options!.map(({ key }) => ({
        key,
        text: '<text of the option>',
    }));
    return {
        questionType: type,
        instructions: '<instructions printed above these questions>',
        ...(optionsOf(type) === 'group' && {
            content: {
                options: [
                    { key: '<letter or numeral>', text: '<its text>' },
                    { key: '<next one>', text: '<its text>' },
                ],
            },
        }),
        questions: [
            {
                number,
                prompt: {
                    text: '<text of the question>',
                    ...(options.length && { options }),
                },
                answers: answerOf(type),
            },
        ],
    };
}

const sectionContent = {
    READING: { passage: '<the whole passage>' },
    LISTENING: { transcript: '<the transcript, only if it is printed>' },
    WRITING: undefined,
    SPEAKING: undefined,
};

/** What a person gives to any AI, together with photos of a book, to get one part back as JSON. */
export function aiPrompt({ examCode, kind, partCode }: PromptChoice) {
    const part = partsOf(examCode).find(({ code }) => code === partCode)!;
    const { sections, ...test } = skeleton({
        examCode,
        kind,
        skill: part.skill,
        partCode,
        title: '<short title: the name of the text or topic>',
        sourceType: 'BOOK',
        sourceRef: '<book, test number and page, if you can see them>',
    });
    const blank = sections!.find((section) => section.partCode === partCode)!;
    const count = blank.groups!.flatMap((group) => group.questions!).length;
    const first = blank.groups![0].questions![0].number;
    const types = typesOf(examCode, partCode);
    let number = first;
    const shape = {
        ...test,
        topic: 'OTHER',
        sections: [
            {
                partCode,
                title: '<title printed above the text>',
                instructions: '<instructions for the whole part>',
                content: sectionContent[part.skill],
                groups: types.map((type) => {
                    const group = example(type, number);
                    number += slotsOf(type, answerOf(type).length);
                    return group;
                }),
            },
        ],
    };
    const listening = part.skill === 'LISTENING';
    return `${opening}

The part is ${partCode} of ${examCode}. It often has ${count} ${count === 1 ? 'question' : 'questions'}, starting with number ${first}. The page decides: copy every question of this part that is printed, and nothing from other parts.

RULES
1. Reply with one JSON object in a code block and nothing else. No comments, no "..." and no part left out to save space.
2. Copy every word exactly as printed. Do not correct, translate, shorten or improve anything, not even a mistake.
3. Take answers only from an answer key you can see. Without one, or if you cannot read it, write "answers": []. Never work out an answer yourself and never guess.
4. Where a picture, chart, map or diagram stands, write [Image: what it shows] in the nearest text field. A person will add the picture later.
5. Where you cannot read the print, write [unreadable].
6. Texts are Markdown, never HTML: an empty line between paragraphs, **bold**, tables as Markdown tables. Keep the letters of paragraphs, such as **A**, at the start of each paragraph.
7. Keep the printed question numbers. If there are none, start with ${first}.
8. Start a new group whenever the instructions or the kind of question change, in the order of the page.${listening ? ' Also start one for each conversation or talk; when its transcript is printed, put it in the "content.transcript" of the group.' : ''}
9. Use only the fields of the shape. Leave out a field when nothing is printed for it, but always keep "answers".
10. The JSON must be valid: write \\" for a quotation mark and \\n for a new line inside a text.

SHAPE
Words in <> say what belongs there. The shape shows one group with one question for each kind of question this part can have. Use the kinds you see on the page, with as many groups, questions and options as are printed.
${JSON.stringify(shape, null, 1)}

KINDS OF QUESTIONS
${types.map((type) => `- ${type}: ${rules[type]}`).join('\n')}

"sourceType" is "BOOK" for a book or magazine, "OFFICIAL_SAMPLE" for a sample test published by the exam itself, and "COMMUNITY" for anything else.
"topic" is what most of the part is about: ${topics.map((topic) => `"${topic}"`).join(', ')}. "OTHER" is for one topic that is not in the list. Leave the field out when the part is about many things.

${promptEnd}`;
}
