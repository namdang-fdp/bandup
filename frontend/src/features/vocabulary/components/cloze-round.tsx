'use client';

import { useRound } from '../hooks/use-round';
import { clozeOf } from '../utils/cloze';
import { pickRound } from '../utils/progress';
import { RoundDone } from './round-done';
import { StudyFrame } from './study-frame';
import { StudyPage, type Study } from './study-page';
import { TypeQuestion } from './type-round';

/** Typing the word that is missing in its example sentence. */
export function ClozeRound({ id }: { id: string }) {
    return (
        <StudyPage id={id} direction="VI_EN" need="example">
            {(study) => <Gaps study={study} />}
        </StudyPage>
    );
}

function Gaps({ study }: { study: Study }) {
    const { deck, cards, direction, queue } = study;
    const round = useRound(cards, () => pickRound(cards, direction));
    const { card, step } = round;
    const cloze = card && clozeOf(card);
    if (!card || !cloze) return <RoundDone study={study} round={round} />;
    return (
        <StudyFrame study={study} progress={round}>
            <TypeQuestion
                key={`${step}.${card.id}`}
                card={card}
                cards={deck.items}
                cloze={cloze}
                onAnswer={(answer) => queue.add(deck.id, [answer])}
                onNext={round.next}
            />
        </StudyFrame>
    );
}
