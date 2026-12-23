// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { TryIt } from '@/features/marketing/components/try-it';
import messages from '../../../../messages/vi.json';

const text = { ...messages.landing.try, soon: messages.landing.soon };
let root: Root;
let container: HTMLElement;

const samples = () => container.querySelectorAll('.try-stair .level').length;
const button = (name: string) =>
    [...container.querySelectorAll('button')].find(
        ({ textContent }) => textContent === name,
    )!;

async function submit(sentence: string) {
    container.querySelector('textarea')!.value = sentence;
    await act(async () => button(text.submit).click());
}

beforeEach(async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    container = document.body.appendChild(document.createElement('div'));
    root = createRoot(container);
    await act(async () => root.render(<TryIt text={text} />));
});

afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
});

it('keeps the samples back until the visitor has written', async () => {
    expect(samples()).toBe(0);
    expect(container.textContent).not.toContain('catch up on sleep');

    for (const blank of ['', '  \n ']) {
        await submit(blank);
        expect(container.textContent).toContain(text.empty);
        expect(samples()).toBe(0);
        expect(document.activeElement?.tagName).toBe('TEXTAREA');
    }
});

it('shows the sentence as it was typed, next to both samples', async () => {
    await submit('I like <b>ngủ</b>');

    expect(samples()).toBe(2);
    expect(container.querySelector('.try-stair li')!.textContent).toContain(
        'I like <b>ngủ</b>',
    );
    expect(container.querySelector('.try-stair b')).toBeNull();
    // The form is gone, so the keyboard has to land on what replaced it.
    expect(document.activeElement?.className).toBe('try-stair');
});

it('starts again with an empty field', async () => {
    await submit('I sleep.');
    await act(async () => button(text.again).click());

    expect(samples()).toBe(0);
    expect(container.querySelector('textarea')!.value).toBe('');
    expect(document.activeElement?.tagName).toBe('TEXTAREA');
});
