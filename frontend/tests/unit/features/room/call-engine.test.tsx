// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { callSession } from '@/features/room/call/session';
import { CallEngine } from '@/features/room/components/call-engine';
import { useRoomSession } from '@/features/room/stores/room-session';
import { setup } from '../../render';

vi.mock('@/features/room/hooks/use-call', () => ({
    useRoomCall: () => ({ data: undefined }),
}));
vi.mock('@/features/room/hooks/use-timer', () => ({
    useRoomTimer: () => ({ data: undefined }),
}));

const screen = setup();
const leave = vi.spyOn(callSession, 'leave').mockImplementation(() => {});

beforeEach(() => {
    vi.useFakeTimers();
    leave.mockClear();
    useRoomSession.setState({ roomId: 'r1' });
});
afterEach(() => vi.useRealTimers());

it('keeps the call from one layout to the next', async () => {
    await screen.render(<CallEngine roomId="r1" />);
    await screen.render(null);
    vi.advanceTimersByTime(3_000);
    await screen.render(<CallEngine roomId="r1" />);
    vi.advanceTimersByTime(60_000);
    expect(leave).not.toHaveBeenCalled();
});

it('ends the call when no page takes it over', async () => {
    await screen.render(<CallEngine roomId="r1" />);
    await screen.render(null);
    expect(leave).not.toHaveBeenCalled();
    vi.advanceTimersByTime(5_000);
    expect(leave).toHaveBeenCalledTimes(1);
});

it('ends the call at once when the learner left the room', async () => {
    await screen.render(<CallEngine roomId="r1" />);
    useRoomSession.setState({ roomId: null });
    await screen.render(null);
    expect(leave).toHaveBeenCalledTimes(1);
});
