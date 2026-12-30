import { z } from 'zod';
import { topics } from '@/lib/exam/exam-structure';
import type { SaveCard, SaveDeck, VocabCard } from '../api/decks';
import { clean } from '../utils/text';

/** What the server will store. It refuses NUL and half a surrogate pair. */
const tidy = (text: string) => clean(text.replaceAll('\0', '').toWellFormed());

const text = (max: number) =>
    z.string().refine((value) => tidy(value).length <= max, 'long');
const needed = (max: number) =>
    text(max).refine((value) => tidy(value), 'required');
const levels = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const;
const lines = (value: string) => value.split('\n').map(tidy).filter(Boolean);

/** The messages are keys of `vocabulary.errors`. The limits are those of VocabItemRequest.java. */
export const deckSchema = z.object({
    title: needed(200),
    description: text(1000),
    topic: z.enum(topics).nullable(),
});

export const maxLength = {
    term: 200,
    meaningVi: 1000,
    partOfSpeech: 50,
    ipa: 200,
    exampleEn: 1000,
    exampleVi: 1000,
    level: 10,
    topic: 100,
    sourceSentence: 1000,
    sourceRef: 300,
} as const;

/** One a line. */
const list = z
    .string()
    .refine(
        (value) =>
            lines(value).length <= 20 &&
            lines(value).every((line) => line.length <= 200),
        'collocations',
    );
const toLevel = (value: string) =>
    levels.find((level) => level === tidy(value).toUpperCase());

export const cardSchema = z.object({
    term: needed(maxLength.term),
    meaningVi: needed(maxLength.meaningVi),
    partOfSpeech: text(maxLength.partOfSpeech),
    ipa: text(maxLength.ipa),
    exampleEn: text(maxLength.exampleEn),
    exampleVi: text(maxLength.exampleVi),
    collocations: list,
    wordFamily: list,
    synonyms: list,
    antonyms: list,
    level: z
        .string()
        .refine((value) => !tidy(value) || !!toLevel(value), 'level'),
    topic: text(maxLength.topic),
    sourceSentence: text(maxLength.sourceSentence),
    sourceRef: text(maxLength.sourceRef),
});
export type CardForm = z.infer<typeof cardSchema>;

/** Every field but the word and its meaning, in the order of the forms. */
export const cardDetails = [
    'partOfSpeech',
    'ipa',
    'exampleEn',
    'exampleVi',
    'collocations',
    'wordFamily',
    'synonyms',
    'antonyms',
    'level',
    'topic',
    'sourceSentence',
    'sourceRef',
] as const satisfies (keyof CardForm)[];
const lists = ['collocations', 'wordFamily', 'synonyms', 'antonyms'] as const;
/** Holds one text a line, so only the server's limits a line apply. */
export const isList = (name: string): name is (typeof lists)[number] =>
    lists.some((list) => list === name);

export const blankCard: CardForm = {
    term: '',
    meaningVi: '',
    partOfSpeech: '',
    ipa: '',
    exampleEn: '',
    exampleVi: '',
    collocations: '',
    wordFamily: '',
    synonyms: '',
    antonyms: '',
    level: '',
    topic: '',
    sourceSentence: '',
    sourceRef: '',
};
export const isBlank = (card: CardForm) =>
    Object.values(card).every((value) => !tidy(value));

/** Blank rows are left out when saving, so nothing in them can be wrong. */
export const rowsSchema = z.object({
    rows: z.array(
        z.custom<CardForm>().superRefine((row, context) => {
            if (isBlank(row)) return;
            for (const { path, message } of cardSchema.safeParse(row).error
                ?.issues ?? [])
                context.addIssue({ code: 'custom', path, message });
        }),
    ),
});

export const toForm = (card: VocabCard): CardForm => ({
    term: card.term,
    meaningVi: card.meaningVi,
    partOfSpeech: card.partOfSpeech ?? '',
    ipa: card.ipa ?? '',
    exampleEn: card.exampleEn ?? '',
    exampleVi: card.exampleVi ?? '',
    collocations: card.collocations.join('\n'),
    wordFamily: card.wordFamily.join('\n'),
    synonyms: card.synonyms.join('\n'),
    antonyms: card.antonyms.join('\n'),
    level: card.level ?? '',
    topic: card.topic ?? '',
    sourceSentence: card.sourceSentence ?? '',
    sourceRef: card.sourceRef ?? '',
});

/** Always every field: the server erases what is left out. */
export const toCard = (form: CardForm): SaveCard => ({
    term: tidy(form.term),
    meaningVi: tidy(form.meaningVi),
    partOfSpeech: tidy(form.partOfSpeech),
    ipa: tidy(form.ipa),
    exampleEn: tidy(form.exampleEn),
    exampleVi: tidy(form.exampleVi),
    collocations: lines(form.collocations),
    wordFamily: lines(form.wordFamily),
    synonyms: lines(form.synonyms),
    antonyms: lines(form.antonyms),
    level: toLevel(form.level),
    topic: tidy(form.topic),
    sourceSentence: tidy(form.sourceSentence),
    sourceRef: tidy(form.sourceRef),
});

export const toDeck = (form: z.infer<typeof deckSchema>): SaveDeck => ({
    title: tidy(form.title),
    description: tidy(form.description),
    topic: form.topic ?? undefined,
});
