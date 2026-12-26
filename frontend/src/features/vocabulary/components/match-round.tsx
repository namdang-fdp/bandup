'use client';

import { Timer } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Image from 'next/image';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import type { VocabCard } from '../api/decks';
import { pickPairs } from '../utils/match';
import { Flip } from './flip-round';
import { MatchBoard } from './match-board';
import { MatchDone } from './match-done';
import { StudyFrame } from './study-frame';
import { StudyPage, type Study } from './study-page';

/** Pairing words with their meanings against the clock. Nothing here counts as a review. */
export function MatchRound({ id }: { id: string }) {
    return (
        <StudyPage id={id} direction="EN_VI" need="pairs">
            {(study) => <Match study={study} />}
        </StudyPage>
    );
}

type Game = { pairs: VocabCard[]; best: number | null };
type Result = { ms?: number; missed: VocabCard[] };

function Match({ study }: { study: Study }) {
    const t = useTranslations('vocabulary.match');
    const { deck, cards } = study;
    const [played, setPlayed] = useState(new Set<string>());
    const [game, setGame] = useState<Game | null>(null);
    const [result, setResult] = useState<Result | null>(null);
    const [studying, setStudying] = useState(0);
    const best = deck.matchBestMs;

    function start() {
        const pairs = pickPairs(cards, played);
        // Everything was played once: start over with all of them.
        const fresh = pairs.some(({ id }) => !played.has(id));
        setPlayed(
            new Set([...(fresh ? played : []), ...pairs.map(({ id }) => id)]),
        );
        setGame({ pairs, best });
        setResult(null);
    }
    if (studying && result)
        return (
            <Flip
                key={studying}
                study={{
                    ...study,
                    cards: cards.filter((card) =>
                        result.missed.some(({ id }) => id === card.id),
                    ),
                    again: () => setStudying(studying + 1),
                }}
            />
        );
    if (game && result)
        return (
            <StudyFrame study={study}>
                <MatchDone
                    deckId={deck.id}
                    {...result}
                    best={game.best}
                    onStudy={() => setStudying(1)}
                    onAgain={start}
                />
            </StudyFrame>
        );
    if (game)
        return (
            <StudyFrame study={study} action={<Clock />} wide>
                <MatchBoard pairs={game.pairs} onDone={setResult} />
            </StudyFrame>
        );
    return (
        <StudyFrame study={study} wide>
            <Card className="enter m-auto w-full max-w-4xl items-center gap-6 px-6 py-12 text-center md:py-16">
                <Image
                    src="/bu-wow.svg"
                    width={220}
                    height={220}
                    alt=""
                    className="size-40 md:size-55"
                />
                <h2 className="text-4xl text-balance md:text-5xl">
                    {t('board')}
                </h2>
                <p className="text-muted-foreground max-w-[40ch] text-lg text-pretty md:text-xl">
                    {t('rules')}
                </p>
                {best !== null && (
                    <p className="text-lg font-bold md:text-xl">
                        {t('best', { seconds: best / 1000 })}
                    </p>
                )}
                <Button
                    autoFocus
                    size="lg"
                    className="h-14 px-10 text-lg"
                    onClick={start}
                >
                    {t('start')}
                </Button>
            </Card>
        </StudyFrame>
    );
}

/** Only to look at: the board measures the time that counts. */
function Clock() {
    const t = useTranslations('vocabulary.match');
    const [seconds, setSeconds] = useState(0);
    useEffect(() => {
        const start = performance.now();
        const timer = setInterval(
            () => setSeconds(Math.floor((performance.now() - start) / 1000)),
            250,
        );
        return () => clearInterval(timer);
    }, []);
    return (
        <span
            role="timer"
            aria-label={t('time')}
            className="flex items-center gap-1.5 text-xl font-extrabold tabular-nums md:text-2xl"
        >
            <Timer aria-hidden className="size-6" />
            {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
        </span>
    );
}
