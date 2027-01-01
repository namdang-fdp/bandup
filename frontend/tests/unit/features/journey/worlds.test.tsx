// @vitest-environment jsdom
import { existsSync, readdirSync } from 'node:fs';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Journey } from '@/features/journey/components/journey';
import { LessonPage } from '@/features/journey/components/lesson';
import { NAMES, portrait, VOICES } from '@/features/journey/data/cast';
import { choice, t, type Lesson } from '@/features/journey/data/lesson';
import type { Pose, Who } from '@/features/journey/data/types';
import {
    finishPlace,
    loadPlaces,
    PLACES,
} from '@/features/journey/logic/places';
import { WORLDS } from '@/features/journey/worlds';
import { casts, worldCast } from '@/features/journey/worlds/cast';
import { buHill } from '@/features/journey/worlds/bu-hill';
import { routesOf, type World } from '@/features/journey/worlds/world';
import { router } from '../../navigation';
import { click, setup, text } from '../../render';
import { chapter } from './sample-chapter';

vi.mock('next/navigation', () => import('../../navigation'));
// The picture needs WebGL; the places do not need the picture.
vi.mock('@/features/journey/components/stage', () => ({
    Stage: ({ children }: { children?: ReactNode }) => children ?? null,
}));

const { render } = setup();
beforeEach(() => {
    localStorage.clear();
    Element.prototype.scrollTo = () => {};
    Element.prototype.scrollIntoView = () => {};
});

describe('every world', () => {
    it('has an address of its own, and its pictures', () => {
        expect(new Set(WORLDS.map(({ id }) => id)).size).toBe(WORLDS.length);
        for (const { island, ticket } of WORLDS)
            for (const name of [
                island.picture,
                `${island.picture}-s`,
                ...(ticket ? [ticket] : []),
            ])
                expect(existsSync(`public/journey/${name}.webp`), name).toBe(
                    true,
                );
    });

    it.each(WORLDS.map((world) => [world.id, world] as const))(
        'keeps the lessons of %s in their places',
        async (_id, { lessons }) => {
            for (const [n, load] of Object.entries(lessons))
                expect((await load!()).lesson.id).toBe(`lesson-${n}`);
        },
    );
});

describe('the people of the worlds', () => {
    it('have an id that nobody else has, and no voice twice in a world', () => {
        const ids = casts.flatMap((cast) => Object.keys(cast));
        expect(Object.keys(worldCast)).toHaveLength(ids.length);
        for (const cast of casts) {
            const voices = Object.keys(cast).map((id) => VOICES[id as Who]);
            expect(new Set([...voices, VOICES.bu]).size).toBe(
                voices.length + 1,
            );
        }
        expect(NAMES.kiki).toBe('Kiki');
        expect(NAMES.tu).toBe('Mr. Tu');
    });

    it('have their portraits in the folder of their world', () => {
        expect(portrait('nam', 'calm')).toBe('/journey/nam-calm.webp');
        for (const { id } of WORLDS.slice(0, 4)) {
            const files = readdirSync(`public/journey/${id}`);
            for (const [, who, pose] of files
                .map((file) => /^([a-z]+)-([a-z]+)\.webp$/.exec(file))
                .filter((found) => found !== null)) {
                if (!(who in worldCast)) continue;
                expect(portrait(who as Who, pose as Pose)).toBe(
                    `/journey/${id}/${who}-${pose}.webp`,
                );
            }
        }
    });
});

describe('a new world', () => {
    const lesson: Lesson = {
        id: 'lesson-1',
        after: 'play-1',
        scene: {
            background: 'bu-hill/film-1',
            actors: [{ who: 'kiki', pose: 'sad', x: 0.6, y: 0.9, size: 0.3 }],
            bu: { x: 0.3, y: 0.9, size: 0.3 },
        },
        lines: [{ who: 'kiki', en: 'Hello!', vi: 'Chào!' }],
        rule: { text: ['Luật'], pair: [t('a', 'a'), t('b', 'b')] },
        exercises: [
            choice('s-1', t('Hi ___', 'Chào ___'), ['a', 'b'], 0, 'Vì thế.'),
        ],
        words: [],
    };
    const world: World = {
        ...buHill,
        id: 'sample',
        title: t('Sample', 'Thế giới mẫu'),
        chapters: {
            1: {
                title: chapter.title,
                load: async () => ({ chapter }),
            },
        },
        lessons: { 1: async () => ({ lesson }) },
    };
    (WORLDS as World[]).push(world);

    it('opens its map, and keeps its own progress', async () => {
        finishPlace('detective-town', 'play-1');
        expect(Object.keys(routesOf(world))).toHaveLength(2);
        await render(<Journey id="sample" />);
        expect(text()).toContain('Thế giới mẫu');
        await click('Chơi tiếp');
        await vi.waitFor(() =>
            expect(router.push).toHaveBeenCalledWith('/journey/sample/play/1'),
        );
        expect(loadPlaces('sample').done).toEqual([]);
        expect(PLACES).toHaveLength(9);
    });

    it('opens its lesson', async () => {
        await render(<LessonPage id="sample" n="1" />);
        await vi.waitFor(() => expect(text()).toContain('Kiki'));
        expect(text()).toContain('Hello!');
    });
});
