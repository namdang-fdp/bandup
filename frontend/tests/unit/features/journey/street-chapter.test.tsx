// @vitest-environment jsdom
import { existsSync } from 'node:fs';
import { act } from 'react';
import { Texture } from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { finishPlace, loadPlaces } from '@/features/journey/logic/places';
import type { Run } from '@/features/journey/street/chapter';
import { chapters } from '@/features/journey/street/chapters';
import { StreetGame } from '@/features/journey/street/components/game';
import { keepGuide } from '@/features/journey/street/logic/save';
import { judge, sentence } from '@/features/journey/street/logic/sentence';
import { WORLDS } from '@/features/journey/worlds';
import { detectiveTown } from '@/features/journey/worlds/detective-town';
import { explore } from '../town/map-checks';
import { setup, text } from '../../render';
import { chapter as sample } from './sample-chapter';

// Node has no canvas to write on, and nothing that draws in 3D.
vi.mock('@/features/town/engine/sign', () => ({
    signTexture: () => new Texture(),
}));
vi.mock('@/features/town/fonts', () => ({ headingFont: '' }));
vi.mock('@react-three/fiber', async (original) => ({
    ...(await original<object>()),
    Canvas: () => null,
}));

const { render } = setup();
beforeEach(() => {
    localStorage.clear();
    keepGuide();
});

/** What `Actors` does for every picture, with the keys you want. */
async function play(run: Run, keys: object, seconds = 0.1) {
    const still = { x: 0, z: 0, run: false, jump: false, use: false };
    await act(async () => {
        for (let time = 0; time < seconds; time += 1 / 60)
            run.step({ ...still, ...keys }, 1 / 60);
    });
}
const press = (...codes: string[]) =>
    act(async () => {
        for (const code of codes)
            window.dispatchEvent(new KeyboardEvent('keydown', { code }));
    });

describe('a new chapter', () => {
    it('plays on the same street, from its goal to its ending', async () => {
        let run!: Run;
        const start: typeof sample.start = (emit) => (run = sample.start(emit));
        await render(
            <StreetGame
                world={detectiveTown}
                chapter={{ ...sample, start }}
                small={false}
            />,
        );
        expect(text()).toContain('Tìm chìa khoá');

        await play(run, { x: 1 }, 1);
        expect(run.walk.near?.kind).toBe('key');
        expect(text()).toContain('Nhặt');
        await play(run, { use: true }, 1 / 60);
        expect(text()).toContain('Nói nó ở đâu');

        await press('Digit1', 'Digit2');
        await press('Enter');
        expect(text()).toContain('What?');
        // The notebook covers the pieces, and they are still there after it.
        await press('Digit2', 'KeyN');
        expect(text()).toContain('A key');
        await press('Digit1');
        await press('KeyN');
        await press('Digit1');
        await press('Enter');

        expect(text()).toContain('The end');
        expect(loadPlaces('detective-town')).toEqual({
            done: ['play-1'],
            built: [
                { place: 'play-1', text: 'It was on the road.', misses: 1 },
            ],
        });
        // Its own saved game, and none of another chapter.
        expect(Object.keys(localStorage).toSorted()).toEqual([
            'bandup.journey.detective-town.v1',
            'bandup.journey.street.guide',
            'bandup.journey.street.sample',
        ]);
    });

    it('goes on where it was, and starts again', async () => {
        localStorage.setItem(
            'bandup.journey.street.sample',
            '{"v":1,"key":true}',
        );
        await render(
            <StreetGame world={detectiveTown} chapter={sample} small={false} />,
        );
        expect(text()).toContain('Nói nó ở đâu');
        await act(async () => sample.restart());
        await render(
            <StreetGame
                world={detectiveTown}
                key="again"
                chapter={sample}
                small={false}
            />,
        );
        expect(text()).toContain('Tìm chìa khoá');
    });
});

describe('the menu', () => {
    const button = (name: string) =>
        [...document.querySelectorAll('button')].find(({ textContent }) =>
            textContent?.includes(name),
        )!;
    const click = (name: string) => act(async () => button(name).click());

    it('shows the keys once, before the first game', async () => {
        localStorage.clear();
        await render(
            <StreetGame world={detectiveTown} chapter={sample} small={false} />,
        );
        expect(text()).toContain('Cách chơi');
        await press('KeyN');
        expect(text()).not.toContain('Manh mối');
        await click('Vào chơi');
        expect(text()).not.toContain('Cách chơi');
        await render(
            <StreetGame
                world={detectiveTown}
                key="again"
                chapter={sample}
                small={false}
            />,
        );
        expect(text()).not.toContain('Cách chơi');
    });

    it('waits with Esc, and asks before it forgets the game', async () => {
        localStorage.setItem(
            'bandup.journey.street.sample',
            '{"v":1,"key":true}',
        );
        await render(
            <StreetGame world={detectiveTown} chapter={sample} small={false} />,
        );
        await press('Escape');
        expect(
            document.querySelector('[role=dialog] a[href*=detective-town]'),
        ).not.toBeNull();
        await click('Âm thanh');
        expect(
            button('Âm thanh').ariaChecked ??
                button('Âm thanh').getAttribute('aria-checked'),
        ).toBe('false');
        await click('Âm thanh');
        await click('Chơi lại từ đầu');
        expect(text()).toContain('Nói nó ở đâu');
        await click('Mất hết màn này');
        expect(text()).toContain('Tìm chìa khoá');
    });
});

it('goes on after Nam in a game that ended with him, and keeps its places', async () => {
    finishPlace('detective-town', 'play-2');
    localStorage.setItem(
        'bandup.journey.street',
        '{"v":1,"segment":"done","slip":true,"solved":["clock","bell","map","phone","tape","ribbon"],"missed":{},"lost":0,"fork":3,"time":300}',
    );
    localStorage.setItem('bandup.journey.street.film', '1');
    const { chapter } = await chapters['2']!.load();
    await render(
        <StreetGame world={detectiveTown} chapter={chapter} small={false} />,
    );
    expect(text()).toContain('Tìm hai người nữa để hỏi');
    expect(loadPlaces('detective-town').done).toEqual(['play-2']);
});

it('marks the place of chapter 2 when all three have spoken', async () => {
    localStorage.setItem(
        'bandup.journey.street',
        '{"v":1,"segment":"done","slip":true,"solved":["clock","bell","map","phone","tape","ribbon"],"missed":{},"lost":0,"fork":3,"time":300,"night":{"step":"end","knocks":{"hoa":0,"tu":0},"missed":{"tu":1},"pinned":{"nam":3,"hoa":0,"tu":4}}}',
    );
    localStorage.setItem('bandup.journey.street.film', '1');
    const { chapter } = await chapters['2']!.load();
    await render(
        <StreetGame world={detectiveTown} chapter={chapter} small={false} />,
    );
    expect(text()).toContain('Vụ án tới đâu rồi?');
    for (const line of [
        'Then I went straight to my next customer.',
        'I was at home all evening.',
        "I didn't leave my booth, not even for a minute.",
        'Is this the booth where you work every night?',
    ])
        expect(text()).toContain(line);
    expect(loadPlaces('detective-town').done).toEqual(['play-2']);
});

it('ends a sentence the way it should', () => {
    expect(sentence({}, ['where', 'is it?'])).toBe('Where is it?');
    expect(sentence({}, ['is it?', 'where'])).toBe('Is it where?');
    expect(sentence({ end: '.' }, ['she', 'was here'])).toBe('She was here.');
    expect(sentence({ end: '.' }, ['here.', 'she was'])).toBe('Here she was.');
    expect(sentence({ end: '.' }, ['Mr. Tu', 'was here'])).toBe(
        'Mr. Tu was here.',
    );
});

it('puts one piece into a gap, and takes every right answer', () => {
    const line = { who: 'hoa', en: 'What?', vi: 'Gì?' } as const;
    const question = {
        ...{ id: '', item: line, why: line, meaning: '', page: 0 },
        start: 'He asked',
        rest: 'the music.',
        end: '.',
        pieces: ['if you had heard', 'did you hear', 'whether you heard'],
        answer: ['if you had heard'],
        also: [['whether you heard']],
        reply: line,
        wrong: [{ line }],
    } as const;
    expect(sentence(question, question.answer)).toBe(
        'He asked if you had heard the music.',
    );
    expect(
        question.pieces.map((piece) => judge(question, [piece]).right),
    ).toEqual([true, false, true]);
});

const every = WORLDS.flatMap((world) =>
    Object.entries(world.chapters).map(
        ([id, entry]) => [world.id, id, entry!] as const,
    ),
);

it('gives every chapter a saved game of its own', async () => {
    for (const [, , { load }] of every) (await load()).chapter.store.keepFilm();
    const films = Object.keys(localStorage).filter((key) =>
        key.endsWith('.film'),
    );
    expect(films).toHaveLength(every.length);
});

describe.each(every)('%s, chapter %s', (_world, id, { load }) => {
    it('has its place, its pictures and a map nobody falls out of', async () => {
        const { chapter } = await load();
        expect(chapter.place).toBe(id === 'boss' ? id : `play-${id}`);
        for (const { picture } of chapter.film ?? [])
            expect(existsSync(`public/journey/${picture}.webp`)).toBe(true);
        const { place, crates, groups, rooms } = chapter.map;
        const boxes = [...place.boxes, ...crates];
        expect(explore({ ...place, boxes }).escape).toBeUndefined();
        for (const { front } of rooms)
            expect(groups.map(({ key }) => key)).toContain(front);
    });
});
