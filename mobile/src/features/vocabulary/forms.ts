import { z } from 'zod';
import { clean } from '../../../../frontend/src/features/vocabulary/utils/text';
import { storable } from '~/lib/text';
import type { SaveCard, SaveDeck, VocabCard } from './api';
import { topics } from './shelves';

const tidy = (text: string) => clean(storable(text));
const text = (max: number) =>
    z.string().refine((value) => tidy(value).length <= max, 'long');
const needed = (max: number) =>
    text(max).refine((value) => tidy(value), 'required');
const lines = (value: string) => value.split('\n').map(tidy).filter(Boolean);
/** One a line. */
const list = z
    .string()
    .refine(
        (value) =>
            lines(value).length <= 20 &&
            lines(value).every((line) => line.length <= 200),
        'collocations',
    );
const levels = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const;
const toLevel = (value: string) =>
    levels.find((level) => level === tidy(value).toUpperCase());

/** The messages are keys of `vocabulary.errors`. The limits are those of VocabItemRequest.java. */
export const deckSchema = z.object({
    title: needed(200),
    description: text(1000),
    topic: z.enum(topics).nullable(),
});
export const maxTerm = 200;
export const cardSchema = z.object({
    term: needed(maxTerm),
    meaningVi: needed(1000),
    partOfSpeech: text(50),
    ipa: text(200),
    exampleEn: text(1000),
    exampleVi: text(1000),
    collocations: list,
    wordFamily: list,
    synonyms: list,
    antonyms: list,
    level: z
        .string()
        .refine((value) => !tidy(value) || !!toLevel(value), 'level'),
    topic: text(100),
    sourceSentence: text(1000),
    sourceRef: text(300),
});
export type CardForm = z.infer<typeof cardSchema>;

/** Every field but the word and its meaning, in the order of the form. */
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

export const toForm = (card?: VocabCard): CardForm => ({
    term: card?.term ?? '',
    meaningVi: card?.meaningVi ?? '',
    partOfSpeech: card?.partOfSpeech ?? '',
    ipa: card?.ipa ?? '',
    exampleEn: card?.exampleEn ?? '',
    exampleVi: card?.exampleVi ?? '',
    collocations: card?.collocations.join('\n') ?? '',
    wordFamily: card?.wordFamily.join('\n') ?? '',
    synonyms: card?.synonyms.join('\n') ?? '',
    antonyms: card?.antonyms.join('\n') ?? '',
    level: card?.level ?? '',
    topic: card?.topic ?? '',
    sourceSentence: card?.sourceSentence ?? '',
    sourceRef: card?.sourceRef ?? '',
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
