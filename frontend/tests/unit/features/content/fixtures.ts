import type { TestDraft } from '@/features/content/api/tests';

type Media = TestDraft['sections'][number]['media'][number];

export const media = (
    id: string,
    file: string,
    kind: Media['kind'] = 'AUDIO',
): Media => ({
    id,
    kind,
    mimeType: kind === 'AUDIO' ? 'audio/mpeg' : 'image/png',
    url: `https://files.test/${file}?signature=${id}`,
});

/** One listening part and one reading part, with the fields the editor does not show. */
export function draft(): TestDraft {
    return {
        id: 'test-1',
        examCode: 'IELTS',
        kind: 'FULL',
        title: 'A test',
        description: 'About it',
        durationSeconds: 3600,
        status: 'DRAFT',
        editVersion: 3,
        sourceType: 'BOOK',
        sourceRef: 'A book',
        book: 'Cambridge IELTS 18',
        bookTest: 3,
        topic: 'HEALTH',
        difficulty: 'HARD',
        derivedFromTestId: null,
        createdBy: 'author-1',
        createdByName: 'An',
        publishedAt: null,
        problems: [],
        sections: [
            {
                id: 's-1',
                skill: 'LISTENING',
                partCode: 'LISTENING_PART_3',
                title: 'Part title',
                instructions: 'Listen.',
                durationSeconds: 600,
                content: { passage: null, transcript: 'Hello.' },
                media: [media('m-1', 'one.mp3')],
                groups: [
                    {
                        id: 'g-1',
                        questionType: 'MULTI_RESPONSE',
                        instructions: 'Choose two.',
                        content: {
                            text: 'Shared text',
                            options: [],
                            transcript: 'Group words',
                        },
                        media: [],
                        questions: [
                            {
                                id: 'q-1',
                                number: 21,
                                points: 2,
                                prompt: {
                                    text: 'Which two?',
                                    options: [
                                        { key: 'A', text: 'a' },
                                        { key: 'B', text: 'b' },
                                        { key: 'C', text: null },
                                    ],
                                },
                                answers: ['A', 'C'],
                                explanation: { vi: 'Vì vậy.', en: 'Because.' },
                                media: [media('m-2', 'two.png', 'IMAGE')],
                            },
                            {
                                id: 'q-2',
                                number: 23,
                                points: 0,
                                prompt: { text: null, options: [] },
                                answers: [],
                                explanation: { vi: null, en: null },
                                media: [],
                            },
                        ],
                    },
                ],
            },
            {
                id: 's-2',
                skill: 'READING',
                partCode: 'READING_PASSAGE_1',
                title: null,
                instructions: null,
                durationSeconds: null,
                content: { passage: 'Text', transcript: null },
                media: [],
                groups: [
                    {
                        id: 'g-2',
                        questionType: 'COMPLETION',
                        instructions: null,
                        content: { text: null, options: [], transcript: null },
                        media: [],
                        questions: [
                            {
                                id: 'q-3',
                                number: 1,
                                points: 1,
                                prompt: { text: 'Gap', options: [] },
                                answers: ['colour', 'color'],
                                explanation: { vi: null, en: null },
                                media: [],
                            },
                        ],
                    },
                ],
            },
        ],
    };
}
