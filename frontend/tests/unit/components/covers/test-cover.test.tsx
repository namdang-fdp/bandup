// @vitest-environment jsdom
import { act } from 'react';
import { expect, it } from 'vitest';
import { TestCover } from '@/components/covers/test-cover';
import type { Skill } from '@/lib/exam/exam-structure';
import { setup } from '../../render';

const screen = setup();
const id = (end: string) => `019b5a00-0000-7000-8000-00000000${end}`;
const drawn = async (end: string, skills: Skill[], coverUrl?: string) => {
    await screen.render(<TestCover test={{ id: id(end), skills, coverUrl }} />);
    return document.querySelector('svg')!.outerHTML;
};

it('draws the same cover for a test every time, and spreads tests over many', async () => {
    const all = new Set<string>();
    for (let n = 0; n < 18; n++)
        all.add(await drawn(n.toString(16).padStart(4, '0'), ['READING']));
    expect(all.size).toBe(18);
    expect(all).toContain(await drawn('0005', ['READING']));
});

it('has something to draw for every test', async () => {
    const strange = ['MAGIC' as Skill];
    for (const skills of [[], strange, ['LISTENING', 'READING'] as Skill[]])
        expect(await drawn('zzzz', skills)).toContain('<path');
});

it('falls back to the drawing when the picture is broken, until there is a new link', async () => {
    await drawn('0001', ['WRITING'], 'https://files/a');
    const picture = () => document.querySelector('img');
    expect(picture()).not.toBeNull();
    await act(async () => picture()!.dispatchEvent(new Event('error')));
    expect(picture()).toBeNull();
    expect(document.querySelector('svg')).not.toBeNull();
    await drawn('0001', ['WRITING'], 'https://files/b');
    expect(picture()!.src).toBe('https://files/b');
});
