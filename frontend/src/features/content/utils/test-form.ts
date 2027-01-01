import {
    blankQuestion,
    letters,
    optionsOf,
    partsOf,
    shapeOf,
    skeleton,
    slotsOf,
    type OptionText,
    type QuestionType,
    type Skill,
} from '@/lib/exam/exam-structure';
import type { MediaKind, SaveTest, TestDraft } from '../api/tests';

/** A test as the editor holds it: the tree of SaveTest, with every field present. */
export type TestForm = {
    examCode: TestDraft['examCode'];
    kind: TestDraft['kind'];
    title: string;
    description: string;
    durationSeconds: number | null;
    sourceType: TestDraft['sourceType'];
    sourceRef: string;
    book: string;
    bookTest: number | null;
    topic: TestDraft['topic'];
    difficulty: TestDraft['difficulty'];
    sections: SectionForm[];
};
export type SectionForm = {
    partCode: string;
    title: string;
    instructions: string;
    durationSeconds: number | null;
    content: { passage: string; transcript: string };
    media: MediaForm[];
    groups: GroupForm[];
    /** Only from pasted JSON: the server keeps the topic of a part that sends none. */
    topic?: TestDraft['topic'];
};
export type GroupForm = {
    questionType: QuestionType;
    instructions: string;
    content: { text: string; options: OptionText[]; transcript: string };
    media: MediaForm[];
    questions: QuestionForm[];
};
export type QuestionForm = {
    number: number;
    prompt: { text: string; options: OptionText[] };
    answers: string[];
    explanation: { vi: string; en: string };
    media: MediaForm[];
};
/** `id` names a file the server has, `uploadKey` one that was just sent. */
export type MediaForm = {
    localId: string;
    kind: MediaKind;
    id?: string;
    uploadKey?: string;
    url: string;
};

type Draft = SaveTest | TestDraft;
type DraftSection = NonNullable<Draft['sections']>[number];
type DraftGroup = NonNullable<DraftSection['groups']>[number];
type DraftQuestion = NonNullable<DraftGroup['questions']>[number];
type DraftMedia = NonNullable<DraftSection['media']>[number];

const toMedia = (media: DraftMedia): MediaForm => ({
    localId: crypto.randomUUID(),
    kind: media.kind,
    id: media.id,
    url: 'url' in media ? media.url : '',
});

const toOptions = (options?: { key: string; text?: string | null }[]) =>
    (options ?? []).map(({ key, text }) => ({ key, text: text ?? '' }));

export const toQuestion = (question: DraftQuestion): QuestionForm => ({
    number: question.number,
    prompt: {
        text: question.prompt.text ?? '',
        options: toOptions(question.prompt.options),
    },
    answers: question.answers ?? [],
    explanation: {
        vi: question.explanation?.vi ?? '',
        en: question.explanation?.en ?? '',
    },
    media: (question.media ?? []).map(toMedia),
});

export const toGroup = (group: DraftGroup): GroupForm => ({
    questionType: group.questionType,
    instructions: group.instructions ?? '',
    content: {
        text: group.content?.text ?? '',
        options: toOptions(group.content?.options),
        transcript: group.content?.transcript ?? '',
    },
    media: (group.media ?? []).map(toMedia),
    questions: (group.questions ?? []).map(toQuestion),
});

export const toSection = (section: DraftSection): SectionForm => ({
    partCode: section.partCode,
    title: section.title ?? '',
    instructions: section.instructions ?? '',
    durationSeconds: section.durationSeconds ?? null,
    content: {
        passage: section.content?.passage ?? '',
        transcript: section.content?.transcript ?? '',
    },
    media: (section.media ?? []).map(toMedia),
    groups: (section.groups ?? []).map(toGroup),
    topic: 'topic' in section ? section.topic : undefined,
});

export const toForm = (test: Draft): TestForm => ({
    examCode: test.examCode,
    kind: test.kind,
    title: test.title,
    description: test.description ?? '',
    durationSeconds: test.durationSeconds ?? null,
    sourceType: test.sourceType,
    sourceRef: test.sourceRef ?? '',
    book: test.book ?? '',
    bookTest: test.bookTest ?? null,
    topic: test.topic ?? null,
    difficulty: test.difficulty ?? null,
    sections: (test.sections ?? []).map(toSection),
});

const toMediaRequest = ({ kind, id, uploadKey }: MediaForm) =>
    id ? { kind, id } : { kind, uploadKey };

export const toRequest = (form: TestForm): SaveTest => ({
    examCode: form.examCode,
    kind: form.kind,
    title: form.title,
    description: form.description || undefined,
    durationSeconds: form.durationSeconds ?? undefined,
    sourceType: form.sourceType,
    sourceRef: form.sourceRef || undefined,
    // Sent when empty too: leaving it out would keep what the server has.
    book: form.book,
    bookTest: form.bookTest ?? undefined,
    topic: form.topic ?? undefined,
    difficulty: form.difficulty ?? undefined,
    sections: form.sections.map((section) => ({
        partCode: section.partCode,
        title: section.title || undefined,
        instructions: section.instructions || undefined,
        durationSeconds: section.durationSeconds ?? undefined,
        content: section.content,
        media: section.media.map(toMediaRequest),
        topic: section.topic ?? undefined,
        groups: section.groups.map((group) => ({
            questionType: group.questionType,
            instructions: group.instructions || undefined,
            content: group.content,
            media: group.media.map(toMediaRequest),
            questions: group.questions.map((question) => ({
                number: question.number,
                prompt: question.prompt,
                // A spelling still to be typed is not an answer yet.
                answers: question.answers.filter((answer) => answer.trim()),
                explanation: question.explanation,
                media: question.media.map(toMediaRequest),
            })),
        })),
    })),
});

/** How many numbers a question takes. */
export const slots = (type: QuestionType, { answers }: { answers: string[] }) =>
    slotsOf(type, answers.length);

/**
 * Numbers restart at 1 with every skill, and a question with several answers takes several. Part
 * practice keeps the number it starts with, so it can match the book it comes from.
 */
export function renumber(form: TestForm): TestForm {
    let skill = '';
    let next = 1;
    return {
        ...form,
        sections: form.sections.map((section) => {
            const own = section.partCode.split('_')[0];
            if (own !== skill)
                next =
                    form.kind === 'PART'
                        ? (section.groups.find((g) => g.questions.length)
                              ?.questions[0].number ?? 1)
                        : 1;
            skill = own;
            return {
                ...section,
                groups: section.groups.map((group) => ({
                    ...group,
                    questions: group.questions.map((question) => {
                        const number = next;
                        next += slots(group.questionType, question);
                        return { ...question, number };
                    }),
                })),
            };
        }),
    };
}

/** Numbers that jump mean that a question is missing. */
const jumps = (section: SectionForm) => {
    let next: number | undefined;
    return section.groups.some((group) =>
        group.questions.some((question) => {
            const wrong = next !== undefined && question.number !== next;
            next = question.number + slots(group.questionType, question);
            return wrong;
        }),
    );
};

/**
 * Counts again after a part came from somewhere else, whose numbers may start anywhere. When its
 * numbers jump they stay, so that the next save reports the place.
 */
export const renumberPasted = (form: TestForm, pasted: SectionForm) =>
    jumps(pasted) ? form : renumber(form);

/** A test made of one pasted part, with the other parts in place and still empty. */
export function withBlankParts(test: SaveTest): SaveTest {
    const given = test.sections ?? [];
    if (test.kind === 'PART' || !given.length) return test;
    const { sections, durationSeconds } = skeleton({
        ...test,
        skill: toSkill(given[0].partCode),
    });
    const order = partsOf(test.examCode).map(({ code }) => code);
    const form = toForm({
        ...test,
        durationSeconds: test.durationSeconds ?? durationSeconds,
        sections: [
            ...given,
            ...sections!.filter(
                ({ partCode }) => !given.some((g) => g.partCode === partCode),
            ),
        ].toSorted(
            (a, b) => order.indexOf(a.partCode) - order.indexOf(b.partCode),
        ),
    });
    return toRequest(form.sections.some(jumps) ? form : renumber(form));
}

const toSkill = (partCode: string) => partCode.split('_')[0] as Skill;

/** Whether replacing this part would lose words or answers. Files do not count: they stay. */
export const hasWords = ({
    title,
    instructions,
    content,
    groups,
}: SectionForm) =>
    [
        title,
        instructions,
        content.passage,
        content.transcript,
        ...groups.flatMap((group) => [
            group.instructions,
            group.content.text,
            group.content.transcript,
            ...group.content.options.map(({ text }) => text),
            ...group.questions.flatMap(({ prompt, answers, explanation }) => [
                prompt.text,
                ...prompt.options.map(({ text }) => text),
                ...answers,
                explanation.vi,
                explanation.en,
            ]),
        ]),
    ].some((text) => text.trim());

/** The most files Spring takes at one place. */
const maxMedia = 5;

/**
 * Puts the files of a part on the one that replaces it. Those of a question or a group follow its
 * number. A file whose place is gone moves up to the part, where the author sees it.
 */
export function keepMedia(old: SectionForm, next: SectionForm): SectionForm {
    const kept = structuredClone(next);
    const places = [
        kept,
        ...kept.groups,
        ...kept.groups.flatMap((group) => group.questions),
    ];
    const put = (media: MediaForm[], home?: { media: MediaForm[] }) =>
        media.forEach((file) =>
            [...(home ? [home] : []), ...places]
                .find((place) => place.media.length < maxMedia)
                ?.media.push(file),
        );
    put(old.media, kept);
    old.groups.forEach((group) => {
        const at = (number?: number) => (g: GroupForm) =>
            g.questions.some((question) => question.number === number);
        put(group.media, kept.groups.find(at(group.questions[0]?.number)));
        group.questions.forEach(({ number, media }) =>
            put(
                media,
                kept.groups
                    .flatMap((g) => g.questions)
                    .find((question) => question.number === number),
            ),
        );
    });
    return kept;
}

/** Every list of files in a fixed order, the same for a form and for what the server answers. */
const mediaLists = <M>(test: {
    sections: {
        media: M[];
        groups: { media: M[]; questions: { media: M[] }[] }[];
    }[];
}): M[][] =>
    test.sections.flatMap((section) => [
        section.media,
        ...section.groups.flatMap((group) => [
            group.media,
            ...group.questions.map((question) => question.media),
        ]),
    ]);

function mapMedia(
    form: TestForm,
    change: (media: MediaForm) => MediaForm[],
): TestForm {
    return {
        ...form,
        sections: form.sections.map((section) => ({
            ...section,
            media: section.media.flatMap(change),
            groups: section.groups.map((group) => ({
                ...group,
                media: group.media.flatMap(change),
                questions: group.questions.map((question) => ({
                    ...question,
                    media: question.media.flatMap(change),
                })),
            })),
        })),
    };
}

/** The part of a signed URL that names the file. The rest changes with every answer. */
export const file = (url: string) => url.split('?')[0];

/**
 * A save gives every file a new id, and the old ones stop working. `saved` is the form that was
 * sent, `form` what the author has made of it since.
 */
export function adoptMediaIds(
    form: TestForm,
    saved: TestForm,
    response: TestDraft,
): TestForm {
    const answered = mediaLists(response).flat();
    const current = new Map(
        mediaLists(saved)
            .flat()
            .map((media, i) => [media.localId, answered[i]]),
    );
    return mapMedia(form, (media) => {
        const { id, url } = current.get(media.localId) ?? {};
        if (!id || !url) return [media];
        // Same file, same address: a new one would stop the audio that is playing.
        const keep = file(url) === file(media.url);
        return [
            {
                ...media,
                id,
                uploadKey: undefined,
                url: keep ? media.url : url,
            },
        ];
    });
}

/** Links stop working after an hour. A test that was read again has new ones. */
export const freshUrl = (test: TestDraft, url: string) =>
    mediaLists(test)
        .flat()
        .find((media) => file(media.url) === file(url))?.url;

/** Puts this tab's version on top of a newer one, whose files have other ids. */
export function rebaseMedia(form: TestForm, latest: TestDraft) {
    const ids = new Map(
        mediaLists(latest)
            .flat()
            .map(({ id, url }) => [file(url), id]),
    );
    let dropped = 0;
    const rebased = mapMedia(form, (media) => {
        if (media.uploadKey) return [media];
        const id = ids.get(file(media.url));
        if (id) return [{ ...media, id }];
        dropped++;
        return [];
    });
    return { form: rebased, dropped };
}

/** Another kind of question: keeps the texts, and the answers and options that still fit. */
export function retype(group: GroupForm, type: QuestionType): GroupForm {
    const sharedBefore = optionsOf(group.questionType) === 'group';
    const shared = optionsOf(type) === 'group';
    const sameAnswers =
        shapeOf(group.questionType) === shapeOf(type) &&
        optionsOf(group.questionType) === optionsOf(type) &&
        optionsOf(type) !== 'fixed';
    return {
        ...group,
        questionType: type,
        content: {
            ...group.content,
            options: !shared
                ? []
                : sharedBefore
                  ? group.content.options
                  : [...letters.slice(0, group.questions.length + 1)].map(
                        (key) => ({ key, text: '' }),
                    ),
        },
        questions: group.questions.map((question) => ({
            ...question,
            prompt: {
                text: question.prompt.text,
                options:
                    optionsOf(type) !== 'own'
                        ? []
                        : question.prompt.options.length
                          ? question.prompt.options
                          : toOptions(blankQuestion(type, 1).prompt.options),
            },
            answers: sameAnswers ? question.answers : [],
        })),
    };
}

/**
 * Takes one option away. Lettered options close the gap, and `rename` moves answers along; it
 * gives null for the option that is gone.
 */
export function removeOption(options: OptionText[], index: number) {
    const lettered = options.every(({ key }, i) => key === letters[i]);
    const left = options.filter((_, i) => i !== index);
    const kept = left.map((option, i) =>
        lettered ? { ...option, key: letters[i] } : option,
    );
    const names = new Map(left.map(({ key }, i) => [key, kept[i].key]));
    return {
        options: kept,
        rename: (key: string) => names.get(key) ?? null,
    };
}

/** With the first letter no option uses yet. */
export function addOption(options: OptionText[]): OptionText[] {
    const key = [...letters].find((l) => !options.some((o) => o.key === l));
    return key ? [...options, { key, text: '' }] : options;
}
