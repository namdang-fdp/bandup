// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { useRenewedMedia } from '@/components/exam/use-renewed-media';
import { setup } from '../../render';

const screen = setup();
afterEach(() => vi.useRealTimers());

function Player({ renew }: { renew: () => Promise<void> }) {
    const { retry } = useRenewedMedia('/a.mp3', renew);
    return <button onClick={retry}>retry</button>;
}

it.each(['before', 'after'])(
    'leaves no timer when it goes away %s the new link arrives',
    async (when) => {
        vi.useFakeTimers();
        let arrive = () => {};
        const renew = () => new Promise<void>((resolve) => (arrive = resolve));
        await screen.render(<Player renew={renew} />);
        const before = vi.getTimerCount();
        document.querySelector('button')!.click();
        if (when === 'after') {
            arrive();
            await vi.advanceTimersByTimeAsync(0);
        }
        await screen.render(null);
        arrive();
        await vi.advanceTimersByTimeAsync(0);
        expect(vi.getTimerCount()).toBeLessThanOrEqual(before);
    },
);
