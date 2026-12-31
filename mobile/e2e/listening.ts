import type { components } from '~/lib/api/schema';
import type { Answer, Request } from './routes';

type Schemas = components['schemas'];

/** Sentences of two seconds with half a second between them. */
const texts = [
    ['The library opens at nine.', 'Thư viện mở cửa lúc chín giờ.'],
    ['Please bring your card.', 'Bạn nhớ mang theo thẻ nhé.'],
    ['It closes early on Sunday.', 'Chủ nhật thư viện đóng cửa sớm.'],
] as const;
const sentenceMs = 2000;
const everyMs = 2500;

const progress = () => ({
    dictation: null as Schemas['SentenceProgressResponse'] | null,
    shadowing: null as Schemas['SentenceProgressResponse'] | null,
});
const done = texts.map(progress);

const clip = (
    more: Partial<Schemas['ClipResponse']>,
): Schemas['ClipResponse'] => ({
    dictationDone: done.filter((one) => one.dictation).length,
    durationMs: texts.length * everyMs,
    id: '7b0c1c5e-0000-4000-8007-000000000001',
    lastPractisedAt: null,
    level: 'B1',
    mediaKind: 'AUDIO',
    partCode: null,
    posterUrl: null,
    sentenceCount: texts.length,
    shadowingDone: done.filter((one) => one.shadowing).length,
    source: 'LESSON',
    testTitle: null,
    timed: true,
    title: 'Giờ mở cửa thư viện',
    topic: 'GRAMMAR',
    ...more,
});
const clips = () => [
    clip({}),
    clip({
        id: '7b0c1c5e-0000-4000-8007-000000000002',
        dictationDone: 0,
        shadowingDone: 0,
        level: null,
        topic: null,
        source: 'VSTEP',
        partCode: 'LISTENING_PART_1',
        testTitle: 'Đề VSTEP số 1',
        title: null,
    }),
];

const data = (value: unknown, meta?: unknown): Answer => ({
    body: { data: value, meta },
});
const plain = (word: string) => word.toLowerCase().replace(/\W/g, '');

/** The bytes RecordingPolicy.java takes: PCM, one channel, 16 kHz, 16 bits. */
function wrongWav(sound: Buffer) {
    if (sound.length < 44 || sound.length > 645_000) return 'size';
    if (sound.toString('latin1', 0, 4) !== 'RIFF') return 'no WAV';
    const format = [20, 22, 34].map((at) => sound.readUInt16LE(at)).join();
    if (format !== '1,1,16' || sound.readUInt32LE(24) !== 16_000)
        return `format ${format}, ${sound.readUInt32LE(24)} Hz`;
    if (sound.readUInt32LE(40) !== sound.length - 44) return 'length';
}

export function listening(
    method: string,
    path: string,
    { body, query, note, wrong }: Request,
): Answer | undefined {
    if (path === '/listening/clips' && method === 'GET') {
        const found = clips().filter((one) =>
            (['source', 'topic', 'level'] as const).every(
                (name) => !query.get(name) || query.get(name) === one[name],
            ),
        );
        return data(found, { total: found.length });
    }
    const [, id, index, action] =
        path.match(
            /^\/listening\/clips\/([\w-]+)(?:\/sentences\/(\d+)\/(\w+))?$/,
        ) ?? [];
    const one = clips().find((clip) => clip.id === id);
    if (!one) return;
    if (!action)
        return method === 'GET'
            ? data({
                  burnedInCaptions: false,
                  clip: one,
                  mediaUrls: [
                      `http://localhost:${process.env.PORT ?? 4010}/media/library.wav`,
                  ],
                  sentences: texts.map(([text], i) => ({
                      ...done[i],
                      index: i,
                      startMs: i * everyMs,
                      endMs: i * everyMs + sentenceMs,
                      text:
                          done[i].dictation || done[i].shadowing ? text : null,
                      wordCount: text.split(' ').length,
                  })),
                  sourceName: null,
                  sourceUrl: null,
                  speechScoring: true,
              } satisfies Schemas['ClipDetailResponse'])
            : undefined;
    if (method !== 'POST') return;
    const i = Number(index);
    const [text, translation] = texts[i];
    const words = text.split(' ');
    if (action === 'open')
        return data({
            givenOnEasy: words.map((_, at) => at).filter((at) => at % 2),
            givenOnMedium: [1],
            index: i,
            text,
            translation,
            words: words.map((word) => ({ text: word, ipa: null })),
        });
    const save = (kind: 'dictation' | 'shadowing', score: number) => {
        const bestScore = Math.max(score, done[i][kind]?.bestScore ?? 0);
        done[i][kind] = {
            lastScore: score,
            bestScore,
            practisedAt: new Date().toISOString(),
            tries: (done[i][kind]?.tries ?? 0) + 1,
        };
        return bestScore;
    };
    if (action === 'dictation') {
        const {
            words: typed,
            revealed,
            difficulty,
        } = body as Schemas['SentenceDictationRequest'];
        if (typed.length !== words.length) {
            wrong('a box for every word');
            return { status: 400 };
        }
        const given = difficulty === 'MEDIUM' ? [1] : [];
        const marks = words.map((word, at) =>
            given.includes(at)
                ? 'GIVEN'
                : revealed.includes(at)
                  ? 'REVEALED'
                  : plain(word) === plain(typed[at])
                    ? 'CORRECT'
                    : 'WRONG',
        );
        const scoredWords = marks.filter((mark) => mark !== 'GIVEN').length;
        const correctWords = marks.filter((mark) => mark === 'CORRECT').length;
        const score = Math.round((100 * correctWords) / scoredWords);
        note('sentence written');
        return data({
            words: marks,
            scoredWords,
            correctWords,
            score,
            bestScore: save('dictation', score),
        });
    }
    if (action === 'shadowing') {
        const problem = Buffer.isBuffer(body) ? wrongWav(body) : 'no sound';
        if (problem) {
            wrong(`a recording: ${problem}`);
            return { status: 422 };
        }
        note('sentence spoken');
        const spoken = words.map((word, at) => ({
            text: word,
            index: at,
            status:
                at === 1 ? ('MISPRONOUNCED' as const) : ('CORRECT' as const),
            score: at === 1 ? 42 : at === 3 ? 70 : 91,
            phonemes:
                at === 1
                    ? [
                          { ipa: 'l', score: 90, heard: null },
                          { ipa: 'aɪ', score: 21, heard: 'ɪ' },
                      ]
                    : [],
            startMs: at * 200,
            endMs: at * 200 + 180,
        }));
        return data({
            accuracy: 84,
            fluency: 88,
            prosody: 71,
            completeness: 100,
            heard: true,
            score: 82,
            bestScore: save('shadowing', 82),
            soundToFix: { wordIndex: 1, phonemeIndex: 1 },
            words: spoken,
        } satisfies Schemas['SentenceShadowingResponse']);
    }
}

/** The recording: one note for each sentence, so nobody's voice is in Git. */
export function recording() {
    const rate = 16_000;
    const samples = (texts.length * everyMs * rate) / 1000;
    const file = Buffer.alloc(44 + samples * 2);
    file.write('RIFF', 0);
    file.writeUInt32LE(36 + samples * 2, 4);
    file.write('WAVEfmt ', 8);
    file.writeUInt32LE(16, 16);
    file.writeUInt16LE(1, 20);
    file.writeUInt16LE(1, 22);
    file.writeUInt32LE(rate, 24);
    file.writeUInt32LE(rate * 2, 28);
    file.writeUInt16LE(2, 32);
    file.writeUInt16LE(16, 34);
    file.write('data', 36);
    file.writeUInt32LE(samples * 2, 40);
    for (let i = 0; i < samples; i++) {
        const ms = (i / rate) * 1000;
        const tone = 330 * (1 + Math.floor(ms / everyMs) / 4);
        const loud = ms % everyMs < sentenceMs ? 6000 : 0;
        file.writeInt16LE(
            Math.round(loud * Math.sin((2 * Math.PI * tone * i) / rate)),
            44 + i * 2,
        );
    }
    return file;
}
