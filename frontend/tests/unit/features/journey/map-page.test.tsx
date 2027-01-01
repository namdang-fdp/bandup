// @vitest-environment jsdom
import type { ReactNode } from 'react';
import { beforeEach, expect, it, vi } from 'vitest';
import { Journey } from '@/features/journey/components/journey';
import { finishPlace } from '@/features/journey/logic/places';
import { router } from '../../navigation';
import { button, click, setup, text } from '../../render';

vi.mock('next/navigation', () => import('../../navigation'));
// The picture needs WebGL; the places do not need the picture.
vi.mock('@/features/journey/components/stage', () => ({
    Stage: ({ children }: { children?: ReactNode }) => children,
}));

const { render } = setup();
beforeEach(() => localStorage.clear());

it('shows the nine places at once, and the first one opens chapter 1', async () => {
    await render(<Journey id="detective-town" />);
    // The films of the chapters tell the story now.
    expect(text()).not.toContain('My birthday present is here!');
    expect(button('Chơi 1')).toBeDefined();
    await click('Chơi tiếp');
    await vi.waitFor(() =>
        expect(router.push).toHaveBeenCalledWith(
            '/journey/detective-town/play/1',
        ),
    );
});

it('keeps the ticket of the last place on the map', async () => {
    const ticket = () =>
        document.querySelector('img[alt="Mảnh vé tàu của bạn"]');
    await render(<Journey id="detective-town" />);
    expect(ticket()).toBeNull();
    finishPlace('detective-town', 'boss');
    await render(<Journey key="again" id="detective-town" />);
    expect(ticket()).not.toBeNull();
});
