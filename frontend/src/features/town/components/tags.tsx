import { useFrame } from '@react-three/fiber';
import { useSyncExternalStore, type ReactNode } from 'react';
import type { TownState } from '../engine/town';
import { usePeople } from '../hooks/use-people';
import type { Crowd } from '../live/crowd';
import { BOARD, ME, placePins, type Pins } from '../live/pins';
import type { Saying, Sayings } from '../live/sayings';
import { Bubble } from './bubble';
import { Tag, usePersonDialogs } from './person';

type TagPinsProps = { town: TownState; crowd: Crowd; pins: Pins };

/** Stands in the canvas, after the camera has moved, and moves the signs that are outside it. */
export function TagPins({ town, crowd, pins }: TagPinsProps) {
    useFrame(({ camera, size }) => placePins(pins, crowd, town, camera, size));
    return null;
}

type TagsProps = {
    alleyId: string;
    /** Whose words show over your own head. */
    me?: string;
    ids: readonly string[];
    pins: Pins;
    sayings: Sayings;
    /** Who talks right now. */
    speaking?: readonly string[];
    /** What hangs over the well. */
    board?: ReactNode;
};

/** A sign over everybody's head. Pressing it says what you can do about them. */
export function Tags({
    alleyId,
    me,
    ids,
    pins,
    sayings,
    speaking = [],
    board,
}: TagsProps) {
    const said = useSyncExternalStore(
        sayings.subscribe,
        sayings.all,
        sayings.all,
    );
    const mine = me && said.get(me);
    const { data = [] } = usePeople(alleyId);
    const { ask, dialogs } = usePersonDialogs(alleyId);
    return (
        <div className="pointer-events-none absolute inset-0 isolate overflow-hidden">
            {data
                .filter(({ me, userId }) => !me && ids.includes(userId))
                .map((person) => (
                    <Pin
                        key={person.userId}
                        id={person.userId}
                        pins={pins}
                        said={said.get(person.userId)}
                    >
                        <Tag
                            alleyId={alleyId}
                            person={person}
                            speaks={speaking.includes(person.userId)}
                            onAsk={(type) => ask({ type, person })}
                        />
                    </Pin>
                ))}
            {board && (
                <Pin id={BOARD} pins={pins}>
                    {board}
                </Pin>
            )}
            {mine && <Pin id={ME} pins={pins} said={mine} />}
            {dialogs}
        </div>
    );
}

type PinProps = {
    id: string;
    pins: Pins;
    said?: Saying;
    children?: ReactNode;
};

/** Something over a head, words above it. */
const Pin = ({ id, pins, said, children }: PinProps) => (
    <div
        ref={(element) => {
            if (!element) return;
            pins.set(id, element);
            return () => void pins.delete(id);
        }}
        className="group absolute top-0 left-0 flex flex-col items-center gap-1.5 will-change-transform"
        // Out of sight until the first frame puts it somewhere.
        style={{ visibility: 'hidden' }}
    >
        {said && <Bubble said={said} />}
        {children}
    </div>
);
