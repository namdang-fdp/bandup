import { expect, it } from 'vitest';
import {
    createDesk,
    type DeskEvent,
} from '@/features/journey/worlds/rule-island/place/desk';

const DT = 1 / 30;
function setup() {
    const events: DeskEvent[] = [];
    const desk = createDesk({
        emit: (event) => events.push(event),
        missed: () => 1,
    });
    const wait = (seconds: number) => {
        for (let time = 0; time < seconds; time += DT) desk.step(DT);
    };
    return { desk, events, wait };
}

it('waits in something that was begun in the middle of something else', () => {
    const { desk, wait } = setup();
    const done: string[] = [];
    desk.play(
        1,
        () => {
            done.push('first');
            desk.play(2, () => done.push('second'));
        },
        () => done.push('never'),
    );
    wait(1.2);
    expect(done).toEqual(['first']);
    expect(desk.plays).toBe(true);
    wait(1);
    expect(done).toEqual(['first']);
    wait(1.2);
    expect(done).toEqual(['first', 'second']);
    expect(desk.plays).toBe(false);
});

it('tells when there is time to answer', () => {
    const { desk, wait } = setup();
    let free = false;
    desk.subscribe(() => (free = !desk.plays));
    desk.play(1, () =>
        desk.choose(
            { id: 'a', ask: { en: '', vi: '' }, options: [] },
            () => {},
        ),
    );
    wait(0.5);
    expect(free).toBe(false);
    wait(1);
    expect(free).toBe(true);
});

it('says one thing after the other, and goes on when nobody tells that it was said', () => {
    const { desk, events, wait } = setup();
    const line = (en: string) => ({ who: 'bu', en, vi: en }) as const;
    desk.play([line('One.')], [line('Two.')]);
    expect(events).toHaveLength(1);
    wait(4);
    expect(events).toHaveLength(2);
    // With a voice it waits until that is over.
    desk.play([line('Three.')], [line('Four.')]);
    desk.talks(true);
    wait(4);
    expect(events).toHaveLength(3);
    desk.talks(false);
    wait(0.1);
    expect(events).toHaveLength(4);
});
