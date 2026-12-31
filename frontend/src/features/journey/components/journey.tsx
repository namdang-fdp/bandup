'use client';

/** Map 5, "Thành Phố Thám Tử": the comic, the island, fourteen places and three endings. */
import { ClipboardList, Map as MapIcon, Volume2, VolumeX } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { clues as cluesOf, levels as levelsOf } from '../data/levels';
import { sideLevel } from '../data/side';
import type { ClueId, Skill, Suspect } from '../data/types';
import { createJourneySound } from '../engine/sound';
import {
    draw,
    finish,
    fresh,
    load,
    loadMuted,
    save,
    saveMuted,
    type Progress,
} from '../logic/progress';
import { Board } from './board';
import { Comic } from './comic';
import { DevPanel } from './dev-panel';
import { Ending } from './ending';
import { GameContext, InkButton } from './game';
import { Island } from './island';
import { LevelView } from './level';
import './journey.css';

type Screen =
    | { name: 'comic' }
    | { name: 'island'; from?: number }
    | { name: 'level'; n: number; round: number }
    | { name: 'side'; skill: Skill }
    | { name: 'ending' };

const never = () => () => {};

/** The saved game is in the browser, so nothing is drawn before it is there. */
export function Journey() {
    const browser = useSyncExternalStore(
        never,
        () => true,
        () => false,
    );
    return browser ? <Game /> : <div className="h-dvh bg-[#2b1259]" />;
}

function Game() {
    const t = useTranslations('journey');
    const [calm] = useState(
        () => matchMedia('(prefers-reduced-motion: reduce)').matches,
    );
    const [sound] = useState(createJourneySound);
    const [progress, setProgress] = useState<Progress>(load);
    const [muted, setMuted] = useState(loadMuted);
    const [screen, setScreen] = useState<Screen>(() => ({
        name: progress.introSeen ? 'island' : 'comic',
    }));
    const [board, setBoard] = useState(false);

    const levels = useMemo(
        () => levelsOf(progress.culprit),
        [progress.culprit],
    );
    const clues = useMemo(() => cluesOf(progress.culprit), [progress.culprit]);
    const game = useMemo(() => ({ sound, calm }), [sound, calm]);

    useEffect(() => sound.dispose, [sound]);
    useEffect(() => {
        const first = () => {
            sound.start();
            sound.setMuted(loadMuted());
        };
        window.addEventListener('pointerdown', first, { once: true });
        window.addEventListener('keydown', first, { once: true });
        return () => {
            window.removeEventListener('pointerdown', first);
            window.removeEventListener('keydown', first);
        };
    }, [sound]);

    function change(now: Progress) {
        setProgress(now);
        save(now);
    }
    function go(to: Screen) {
        sound.hush();
        globalThis.speechSynthesis?.cancel();
        setScreen(to);
    }
    const enter = (n: number) => go({ name: 'level', n, round: Date.now() });
    function newGame(culprit: Suspect) {
        change(fresh(culprit));
        go({ name: 'comic' });
    }

    const found = levels
        .filter((l) => progress.done.includes(l.n))
        .flatMap((l) => l.clues)
        .map((id: ClueId) => clues[id]);

    return (
        <GameContext value={game}>
            <main
                data-journey
                data-culprit={progress.culprit}
                data-screen={screen.name}
                className="relative h-dvh w-full overflow-hidden bg-[#2b1259] text-base select-none"
            >
                <h1 className="sr-only">{t('title')}</h1>
                {screen.name === 'comic' && (
                    <Comic
                        onDone={() => {
                            change({ ...progress, introSeen: true });
                            go({ name: 'island' });
                        }}
                    />
                )}
                {screen.name === 'island' && (
                    <Island
                        levels={levels}
                        progress={progress}
                        from={screen.from}
                        onOpen={enter}
                        onSide={(skill) => go({ name: 'side', skill })}
                    />
                )}
                {screen.name === 'level' && (
                    <LevelView
                        key={`${screen.n}-${screen.round}`}
                        level={levels[screen.n - 1]}
                        clues={clues}
                        onDone={(wrong) => {
                            const level = levels[screen.n - 1];
                            const now = finish(
                                progress,
                                screen.n,
                                wrong,
                                level.skill,
                            );
                            change(
                                screen.n === 14 ? { ...now, ended: true } : now,
                            );
                            go(
                                screen.n === 14
                                    ? { name: 'ending' }
                                    : { name: 'island', from: screen.n },
                            );
                        }}
                    />
                )}
                {screen.name === 'side' && (
                    <LevelView
                        key={screen.skill}
                        level={sideLevel(screen.skill, progress.wrong, levels)}
                        clues={clues}
                        onDone={() => {
                            change({
                                ...progress,
                                side: progress.side.filter(
                                    (s) => s !== screen.skill,
                                ),
                                sideDone: [
                                    ...new Set([
                                        ...progress.sideDone,
                                        screen.skill,
                                    ]),
                                ],
                            });
                            go({ name: 'island' });
                        }}
                    />
                )}
                {screen.name === 'ending' && (
                    <Ending
                        culprit={progress.culprit}
                        onReplay={() => newGame(draw(progress.culprit))}
                        onMap={() => go({ name: 'island' })}
                    />
                )}

                <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-2 p-2 pt-[max(0.5rem,env(safe-area-inset-top))]">
                    <div className="pointer-events-auto flex gap-2">
                        {screen.name !== 'island' &&
                            screen.name !== 'comic' && (
                                <InkButton
                                    tone="night"
                                    data-play="island"
                                    onClick={() => go({ name: 'island' })}
                                    aria-label={t('island')}
                                    className="flex items-center gap-1.5 px-3"
                                >
                                    <MapIcon className="size-5" />
                                    <span className="hidden sm:inline">
                                        {t('island')}
                                    </span>
                                </InkButton>
                            )}
                        {screen.name === 'island' && (
                            <p className="font-heading rounded-xl border-[2.5px] border-[#3b1d4f] bg-[#fff6e6] px-3 py-1.5 leading-tight font-extrabold text-[#3b1d4f]">
                                {t('title')}
                                <span className="block text-xs text-[#c2306f]">
                                    {t('progress', {
                                        done: progress.done.length,
                                    })}
                                </span>
                            </p>
                        )}
                    </div>
                    <div className="pointer-events-auto flex gap-2">
                        {screen.name !== 'comic' &&
                            screen.name !== 'ending' && (
                                <InkButton
                                    tone="night"
                                    data-play="board"
                                    onClick={() => setBoard(true)}
                                    aria-label={t('board')}
                                    className="relative flex items-center gap-1.5 px-3"
                                >
                                    <ClipboardList className="size-5" />
                                    <span className="hidden sm:inline">
                                        {t('board')}
                                    </span>
                                    {found.length > 0 && (
                                        <span
                                            key={found.length}
                                            className="journey-pop absolute -top-2 -right-2 grid size-6 place-items-center rounded-full bg-[#e8468a] text-xs text-white"
                                        >
                                            {found.length}
                                        </span>
                                    )}
                                </InkButton>
                            )}
                        <InkButton
                            tone="night"
                            aria-pressed={muted}
                            aria-label={muted ? t('soundOn') : t('soundOff')}
                            onClick={() => {
                                sound.start();
                                sound.setMuted(!muted);
                                saveMuted(!muted);
                                setMuted(!muted);
                            }}
                            className="px-3"
                        >
                            {muted ? (
                                <VolumeX className="size-5" />
                            ) : (
                                <Volume2 className="size-5" />
                            )}
                        </InkButton>
                    </div>
                </div>
                {board && (
                    <Board clues={found} onClose={() => setBoard(false)} />
                )}
                {process.env.NODE_ENV === 'development' && (
                    <DevPanel
                        culprit={progress.culprit}
                        onNew={newGame}
                        onJump={(n) => {
                            change({ ...progress, introSeen: true });
                            enter(n);
                        }}
                        onEnd={() => go({ name: 'ending' })}
                    />
                )}
            </main>
        </GameContext>
    );
}
