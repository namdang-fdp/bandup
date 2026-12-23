'use client';

import dynamic from 'next/dynamic';
import { useEffect, useState, type RefObject } from 'react';
import { loadFont } from '../engine/font';
import { drawsInk } from '../engine/support';
import { signFamily } from '../fonts';

const HillScene = dynamic(
    () =>
        Promise.all([import('./hill-scene'), loadFont(signFamily)]).then(
            ([scene]) => scene.HillScene,
        ),
    { ssr: false },
);

/** The wide window landing.css pins the climb in. Phones keep the pictures: live 3D stutters on them. */
const ROOM =
    '(prefers-reduced-motion: no-preference) and (min-width: 900px) and (min-height: 600px)';

/**
 * The stair hill in live 3D, filling its parent. It draws nothing where 3D would not run well,
 * so put a still picture behind it. `progress` goes from 0 (the street) to 1 (C1).
 */
export function Hill({ progress }: { progress: RefObject<number> }) {
    const [live, setLive] = useState(false);
    const [failed, setFailed] = useState(false);
    const [fail] = useState(() => () => setFailed(true));

    useEffect(() => {
        const room = matchMedia(ROOM);
        const check = () => setLive(room.matches && drawsInk(true));
        // The words and the still picture come first.
        const id = setTimeout(check, 400);
        room.addEventListener('change', check);
        return () => {
            clearTimeout(id);
            room.removeEventListener('change', check);
        };
    }, []);

    return live && !failed && <HillScene progress={progress} onFail={fail} />;
}
