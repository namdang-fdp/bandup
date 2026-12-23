// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest';
import * as api from '@/features/content/api/tests';
import { NewTest } from '@/features/content/components/new-test';
import { skeleton } from '@/features/content/utils/exam-structure';
import { ApiError } from '@/lib/api/errors';
import messages from '../../../../messages/vi.json';
import { button, click, setup, text, write } from './render';

const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => router }));
vi.mock('@/features/content/api/tests');

const { new: copy } = messages.content;
const screen = setup();
beforeEach(() => vi.clearAllMocks());
const chosen = () =>
    [...document.querySelectorAll('[role=radio][aria-checked=true]')].map(
        (item) => item.textContent,
    );
const title = () =>
    document.querySelector<HTMLInputElement>('input[name=title]')!;

it('creates the chosen skeleton once', async () => {
    let finish = (test: unknown) => void test;
    vi.mocked(api.createTest).mockReturnValue(
        new Promise((resolve) => (finish = resolve as never)),
    );
    await screen.render(<NewTest />);
    expect(button(copy.next)!.disabled).toBe(true);
    await click('VSTEP');
    await click(copy.next);
    await click(copy.parts.SKILL.title);
    expect(button(copy.next)!.disabled).toBe(true);
    await click(messages.content.skill.LISTENING);
    await click(copy.next);
    await write(title(), '  Ga tàu  ');
    const create = button(copy.create)!;
    create.click();
    await click(create);
    expect(api.createTest).toHaveBeenCalledTimes(1);
    expect(vi.mocked(api.createTest).mock.calls[0][0]).toEqual(
        skeleton({
            examCode: 'VSTEP',
            kind: 'SKILL',
            skill: 'LISTENING',
            title: 'Ga tàu',
            sourceType: 'COMMUNITY',
        }),
    );
    finish({ id: 't-9' });
    await vi.waitFor(() =>
        expect(router.replace).toHaveBeenCalledWith('/my/tests/t-9'),
    );
});

it('asks for a title and keeps it after a failure', async () => {
    vi.mocked(api.createTest).mockRejectedValue(
        new ApiError(409, 'TOO_MANY_DRAFTS'),
    );
    await screen.render(<NewTest />);
    await click('IELTS');
    await click(copy.next);
    await click(copy.parts.FULL.title);
    await click(copy.next);
    await click(copy.create);
    expect(text()).toContain(messages.content.validation.title);
    expect(api.createTest).not.toHaveBeenCalled();
    await write(title(), 'Đề 1');
    await click(copy.create);
    expect(text()).toContain(messages.errors.TOO_MANY_DRAFTS);
    expect(title().value).toBe('Đề 1');
    await click(copy.create);
    expect(api.createTest).toHaveBeenCalledTimes(2);
});

it('remembers choices, but not a part the other exam lacks', async () => {
    await screen.render(<NewTest />);
    await click('VSTEP');
    await click(copy.next);
    await click(copy.parts.PART.title);
    await click(messages.content.skill.READING);
    await click('Bài đọc 4');
    await click(copy.back);
    expect(chosen()).toEqual([expect.stringContaining('VSTEP')]);
    await click(copy.next);
    expect(chosen()).toContain('Bài đọc 4');
    await click(copy.back);
    await click('IELTS');
    await click(copy.next);
    expect(chosen()).toContain(messages.content.skill.READING);
    expect(chosen()).not.toContain('Bài đọc 4');
    expect(button(copy.next)!.disabled).toBe(true);
});
