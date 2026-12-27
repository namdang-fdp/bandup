import { z } from 'zod';
import { findAnswer } from '@/lib/ai-answer';
import type { NewIdeaQuestion } from '../api/ideas';
import type { CardForm } from '../schemas/deck';

/** The last line. What a chat was copied with ends here, and the answer starts. */
export const promptEnd =
    'What to work from is attached to this message or follows below.';

const rules = (key: string) =>
    `Reply with one JSON object in a code block and nothing else. No comments, no "..." and nothing left out to save space. The JSON must be valid: write \\" for a quotation mark inside a text. Texts are plain, without Markdown or HTML. Leave out a field of ${key} when you are not sure of it.`;

const optional = z
    .string()
    .nullish()
    .transform((value) => value ?? '');
const list = z
    .array(z.string())
    .nullish()
    .transform((value) => (value ?? []).join('\n'));
/** The limits of each field are checked in the table, where they can be corrected. */
const cards = z
    .object({
        items: z
            .array(
                z.object({
                    term: z.string(),
                    meaningVi: z.string(),
                    partOfSpeech: optional,
                    ipa: optional,
                    exampleEn: optional,
                    exampleVi: optional,
                    collocations: list,
                    wordFamily: list,
                    synonyms: list,
                    antonyms: list,
                    level: optional,
                    topic: optional,
                    sourceSentence: optional,
                    sourceRef: optional,
                }),
            )
            .min(1)
            .max(500),
    })
    .transform(({ items }): CardForm[] => items);

/** What a person gives to any AI, with a word list or a topic, to get cards back as JSON. */
export const cardPrompt = `Make vocabulary cards for a Vietnamese learner of English.

RULES
1. If a word list is attached, make one card for each word or phrase on it, in its order, and add no other words. If only a topic or a text is given, choose the 30 words and phrases that are most useful for an English exam.
2. If there are more than 60 words, stop after 60 complete cards. I will ask for the rest.
3. "meaningVi" is the meaning in natural Vietnamese, short, in the sense the list uses.
4. "partOfSpeech" is in Vietnamese: "danh từ", "động từ", "tính từ", "trạng từ", "cụm động từ" or "cụm từ". "ipa" is British, between slashes.
5. "exampleEn" is a new sentence you write yourself, 8 to 15 words, that contains the word. Do not copy a sentence from the page. "exampleVi" is its translation.
6. "collocations" holds up to 4 English phrases the word is often part of.
7. "wordFamily" holds up to 6 words of the same root, "synonyms" and "antonyms" up to 4 words each in the sense of the card. "level" is "A1", "A2", "B1", "B2", "C1" or "C2". "topic" is one or two English words.
8. "sourceSentence" is the sentence of an attached text that has the word, copied word for word, and "sourceRef" says which book, test or page it is. Leave both out when the word came from no text. Never make them up.
9. ${rules('a card')}

SHAPE
${JSON.stringify(
    {
        items: [
            {
                term: '<English word or phrase>',
                meaningVi: '<meaning in Vietnamese>',
                partOfSpeech: '<part of speech>',
                ipa: '</…/>',
                exampleEn: '<sentence>',
                exampleVi: '<its translation>',
                collocations: ['<phrase>', '<phrase>'],
                wordFamily: ['<word>'],
                synonyms: ['<word>'],
                antonyms: ['<word>'],
                level: '<level>',
                topic: '<topic>',
                sourceSentence: '<sentence of the text>',
                sourceRef: '<book, test and page>',
            },
        ],
    },
    null,
    1,
)}

${promptEnd}`;

export const readCards = (text: string) =>
    findAnswer(text, { schema: cards, promptEnd, key: 'items' });

export const topics: NewIdeaQuestion['topic'][] = [
    'ENVIRONMENT',
    'EDUCATION',
    'TECHNOLOGY',
    'HEALTH',
    'TRAVEL',
    'FAMILY',
];
export const kinds: NewIdeaQuestion['kind'][] = [
    'SPEAKING_1',
    'SPEAKING_3',
    'WRITING',
];

/** The limits of AddIdeaQuestionsRequest.java. */
const prompt = z
    .string()
    .trim()
    .min(1)
    .max(500)
    .refine((value) => !/\0|\p{Cs}/u.test(value), 'characters');
const questions = z
    .object({
        questions: z
            .array(
                z.object({
                    topic: z.enum(topics),
                    kind: z.enum(kinds),
                    promptEn: prompt,
                    promptVi: prompt,
                }),
            )
            .min(1)
            .max(100),
    })
    .transform(({ questions }): NewIdeaQuestion[] => questions);

/** What a person gives to any AI, with pages or a wish, to get questions back as JSON. */
export const questionPrompt = `Prepare short questions that a Vietnamese learner answers in English, in two to six sentences.

RULES
1. If questions are attached, take those and leave out what is not a question to answer in a few sentences. Otherwise write 20 new ones, spread over the topics and kinds, or as I ask below.
2. "topic" is the closest of ${topics.map((topic) => `"${topic}"`).join(', ')}. Leave out a question that fits none of them.
3. "kind" is "SPEAKING_1" for a simple question about the learner's own life, "SPEAKING_3" for a question about society that needs reasons, and "WRITING" for an opinion to write down and support.
4. "promptEn" is the question in English, at most 300 characters. "promptVi" says the same in natural Vietnamese.
5. No question twice, and at most 100.
6. ${rules('a question').replace(/ Leave out a field.*/, '')}

SHAPE
${JSON.stringify(
    {
        questions: [
            {
                topic: '<topic>',
                kind: '<kind>',
                promptEn: '<question in English>',
                promptVi: '<the same in Vietnamese>',
            },
        ],
    },
    null,
    1,
)}

${promptEnd}`;

export const readQuestions = (text: string) =>
    findAnswer(text, { schema: questions, promptEnd, key: 'questions' });
