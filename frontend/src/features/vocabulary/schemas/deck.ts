import { z } from 'zod';
import type { SaveCard, SaveDeck, VocabCard } from '../api/decks';
import { clean } from '../utils/text';

/** What the server will store. It refuses NUL and half a surrogate pair. */
const tidy = (text: string) => clean(text.replaceAll('\0', '').toWellFormed());

const text = (max: number) =>
    z.string().refine((value) => tidy(value).length <= max, 'long');
const needed = (max: number) =>
    text(max).refine((value) => tidy(value), 'required');
const lines = (value: string) => value.split('\n').map(tidy).filter(Boolean);

/** The messages are keys of `vocabulary.errors`. The limits are those of VocabItemRequest.java. */
export const deckSchema = z.object({
    title: needed(200),
    description: text(1000),
});

export const maxLength = {
    term: 200,
    meaningVi: 1000,
    partOfSpeech: 50,
    ipa: 200,
    exampleEn: 1000,
    exampleVi: 1000,
} as const;

export const cardSchema = z.object({
    term: needed(maxLength.term),
    meaningVi: needed(maxLength.meaningVi),
    partOfSpeech: text(maxLength.partOfSpeech),
    ipa: text(maxLength.ipa),
    exampleEn: text(maxLength.exampleEn),
    exampleVi: text(maxLength.exampleVi),
    /** One a line. */
    collocations: z
        .string()
        .refine(
            (value) =>
                lines(value).length <= 20 &&
                lines(value).every((line) => line.length <= 200),
            'collocations',
        ),
});
export type CardForm = z.infer<typeof cardSchema>;

export const blankCard: CardForm = {
    term: '',
    meaningVi: '',
    partOfSpeech: '',
    ipa: '',
    exampleEn: '',
    exampleVi: '',
    collocations: '',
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
});

export const toDeck = (form: z.infer<typeof deckSchema>): SaveDeck => ({
    title: tidy(form.title),
    description: tidy(form.description),
});
