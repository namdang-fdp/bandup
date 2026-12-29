'use client';

import { Canvas, useFrame } from '@react-three/fiber';
import { useEffect, useState } from 'react';
import { MathUtils, PCFShadowMap, type PerspectiveCamera } from 'three';
import type { Offer } from '../engine/player';
import { createTown, type TownState } from '../engine/town';
import type { Talk } from '../engine/visit';
import { useDoor } from '../hooks/use-door';
import { useFreeMouse } from '../hooks/use-free-mouse';
import { useMood } from '../hooks/use-mood';
import { useStroll } from '../hooks/use-stroll';
import type { Pins } from '../live/pins';
import { alley } from '../maps/alley';
import { cafe } from '../maps/cafe';
import { Board } from './board';
import { Chat } from './chat';
import { Company } from './company';
import { Gestures } from './gestures';
import { Hud } from './hud';
import { Cat, Maggie } from './neighbours';
import { Others } from './others';
import { Alley, Cafe } from './places';
import { Player } from './player';
import { TagPins, Tags } from './tags';
import { Sky } from './sky';
import { Tom } from './tom';
import { Voice } from './voice';

/** Pixels drawn for each one of the page. */
const SHARP: [number, number] = [1.25, 1.5];

type InkProps = {
    town: TownState;
    /** How much of the full resolution is drawn. */
    share: number;
    onShare: (share: number) => void;
};

function Ink({ town, share, onShare }: InkProps) {
    // A priority above zero hands the drawing over to us.
    useFrame(({ gl, scene, camera }, dt) => {
        town.ink.render(gl, scene, camera as PerspectiveCamera);
        const next = town.quality.next(dt);
        if (next !== share) onShare(next);
    }, 1);
    return null;
}

/** Only asks for the turn of who is signed in. */
function Called() {
    useFreeMouse();
    return null;
}

type SceneProps = {
    /** Visitors walk alone. */
    signedIn?: boolean;
};

export function Scene({ signedIn = false }: SceneProps) {
    const [town] = useState(() =>
        createTown(
            { alley, cafe },
            matchMedia('(prefers-reduced-motion: reduce)').matches,
        ),
    );
    const [mood, setMood] = useMood();
    const [muted, setMuted] = useState(false);
    const [share, setShare] = useState(1);
    const [offer, setOffer] = useState<Offer>();
    const [talk, setTalk] = useState<Talk>();
    const { leaving, go } = useDoor(town);
    const stroll = useStroll(town.spot, signedIn);
    const [speaking, setSpeaking] = useState<readonly string[]>([]);
    const [pins] = useState<Pins>(() => new Map());

    useEffect(() => {
        const { start } = town.sound;
        window.addEventListener('keydown', start);
        window.addEventListener('pointerdown', start);
        return () => {
            window.removeEventListener('keydown', start);
            window.removeEventListener('pointerdown', start);
            town.dispose();
        };
    }, [town]);
    useEffect(() => town.sound.setMood(mood), [town, mood]);

    return (
        <>
            <Canvas
                flat
                // The sky asks for new shadows when the sun moves.
                shadows={{ type: PCFShadowMap, autoUpdate: false }}
                // Kept here, because the canvas sets it again whenever the page renders.
                dpr={
                    share === 1
                        ? SHARP
                        : MathUtils.clamp(devicePixelRatio, ...SHARP) * share
                }
                gl={{ antialias: false }}
                camera={{ fov: 42, near: 0.1, far: 90 }}
            >
                {/* The rest looks at where the player and the camera are now. */}
                <Player
                    town={town}
                    gesture={() =>
                        stroll.visit &&
                        stroll.sayings.gesture(stroll.visit.userId)
                    }
                    onOffer={setOffer}
                    onTalk={setTalk}
                    onDoor={go}
                />
                <Sky mood={mood} town={town} />
                <Alley town={town} />
                <Cafe town={town} />
                <Tom town={town} />
                <Maggie town={town} />
                <Cat town={town} mood={mood} />
                <Others
                    town={town}
                    crowd={stroll.crowd}
                    sayings={stroll.sayings}
                    ids={stroll.people}
                />
                <TagPins town={town} crowd={stroll.crowd} pins={pins} />
                <Ink town={town} share={share} onShare={setShare} />
            </Canvas>
            {/* A little faster than the door, so it is dark by then. */}
            <div
                className={`pointer-events-none absolute inset-0 bg-[#351d2d] transition-opacity duration-200 motion-reduce:duration-0 ${leaving ? '' : 'opacity-0'}`}
            />
            {stroll.visit && (
                <Tags
                    alleyId={stroll.visit.id}
                    me={stroll.visit.userId}
                    ids={stroll.people}
                    pins={pins}
                    sayings={stroll.sayings}
                    speaking={speaking}
                    board={
                        <Board
                            alleyId={stroll.visit.id}
                            onCheer={() => stroll.show('CLAP')}
                        />
                    }
                />
            )}
            {stroll.state === 'inside' && stroll.visit && (
                <>
                    <Called />
                    <Chat
                        alleyId={stroll.visit.id}
                        me={stroll.visit.userId}
                        locked={stroll.visit.locked}
                    />
                    <div className="absolute right-4.5 bottom-21 z-10 flex flex-col items-end gap-2.5">
                        <Gestures onShow={stroll.show} />
                        {stroll.visit.calls && (
                            <Voice
                                alleyId={stroll.visit.id}
                                town={town}
                                crowd={stroll.crowd}
                                muted={muted}
                                onSpeaking={setSpeaking}
                            />
                        )}
                    </div>
                </>
            )}
            <div className="pointer-events-none absolute top-19 left-4.5 z-10 max-w-[calc(100%-2.25rem)] *:pointer-events-auto">
                <Company stroll={stroll} />
            </div>
            <Hud
                mood={mood}
                onMood={setMood}
                muted={muted}
                onMute={() => setMuted(town.sound.toggleMute())}
                onEnter={town.controls.lock}
                offer={leaving ? undefined : offer}
                talk={leaving ? undefined : talk}
                onChoose={town.visit?.choose}
            />
        </>
    );
}
