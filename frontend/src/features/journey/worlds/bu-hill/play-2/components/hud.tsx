import type { HudProps } from '../../../../street/chapter';
import { AskBar, Choices, Reason, useHud } from '../../place/panels';
import { answers } from '../data/talk';
import type { LineRun } from '../engine/run';

export function Hud({ game, covered, off }: HudProps<LineRun>) {
    const { street, run } = game;
    useHud(street);
    if (off) return null;
    const { choosing } = run;
    return (
        <>
            <AskBar game={game as never} covered={covered} />
            {choosing && (
                <Choices
                    title={{ en: 'Tell Linh', vi: 'Trả lời Linh' }}
                    why={{
                        en: 'The label says: Linh, number seven.',
                        vi: 'Nhãn trên bể ghi: Linh, số bảy. Nói với Linh cá của ai.',
                    }}
                    options={answers}
                    covered={covered}
                    onPick={(id) => run.choose(id as 'yours')}
                />
            )}
            {!covered && (
                <Reason
                    note={run.notes.now}
                    high={!!run.asker.now}
                    higher={choosing}
                />
            )}
        </>
    );
}
