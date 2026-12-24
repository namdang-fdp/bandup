// @vitest-environment jsdom
import { act } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { serverNow } from '@/features/practice/api/attempts';
import {
    useCountdown,
    useIsPast,
} from '@/features/practice/hooks/use-countdown';
import { setup, text } from '../../render';

vi.mock('@/features/practice/api/attempts', () => ({ serverNow: vi.fn() }));

const screen = setup();
const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const at = (seconds: number) =>
    new Date(serverNow() + seconds * 1000).toISOString();

const renders = vi.fn();
function Probe({ deadlineAt }: { deadlineAt: string | null }) {
    return <p>{String(useCountdown(deadlineAt))}</p>;
}
function Past({ deadlineAt }: { deadlineAt: string | null }) {
    renders();
    return <p>{String(useIsPast(deadlineAt))}</p>;
}

beforeEach(() => {
    vi.useFakeTimers();
    vi.mocked(serverNow).mockImplementation(() => Date.now());
});
afterEach(() => vi.useRealTimers());

it('counts down on the clock of the server and stops at zero', async () => {
    vi.mocked(serverNow).mockImplementation(() => Date.now() + 60_000);
    await screen.render(<Probe deadlineAt={at(3)} />);
    expect(text()).toBe('3');
    await wait(1000);
    expect(text()).toBe('2');
    await wait(5000);
    expect(text()).toBe('0');
});

it('shows the right time at once after the tab has slept', async () => {
    await screen.render(<Probe deadlineAt={at(900)} />);
    vi.setSystemTime(Date.now() + 600_000);
    await act(async () =>
        document.dispatchEvent(new Event('visibilitychange')),
    );
    expect(text()).toBe('300');
});

it('has nothing to count without a deadline', async () => {
    await screen.render(<Probe deadlineAt={null} />);
    expect(text()).toBe('null');
    expect(vi.getTimerCount()).toBe(0);
});

it('tells when a moment has passed, without a render every second', async () => {
    await screen.render(<Past deadlineAt={at(30)} />);
    expect(text()).toBe('false');
    renders.mockClear();
    await wait(29_000);
    expect(renders).not.toHaveBeenCalled();
    await wait(1000);
    expect(text()).toBe('true');
});
