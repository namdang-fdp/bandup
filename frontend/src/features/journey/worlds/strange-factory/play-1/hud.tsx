import type { HudProps } from '../../../street/chapter';
import { ResultCard, ClueList } from '../kit/result';
import { DeskPanels, Sheet, useRun } from '../kit/hud';
import { t } from '../kit/ask';
import { itemOf, reports, sheet, sign } from './data';
import type { GoodsRun } from './run';

export function Hud({ game, covered, off }: HudProps<GoodsRun>) {
    const { run } = game;
    useRun(game, () => run.on?.id);
    const hides = covered || off;
    const { desk, on } = run;
    const { step } = run.game;
    const free = !hides && !desk.reads;
    return (
        <>
            {free && step === 'gate' && (
                <Sheet
                    wide
                    head={t('The sign on the gate', 'Tấm bảng trên cổng')}
                    en={sign.en}
                    tone="bg-[#dff0ee]"
                />
            )}
            {free && step === 'belt' && on && (
                <Sheet
                    key={on.id}
                    head={t('The label says', 'Nhãn ghi')}
                    en={itemOf(on.id).label}
                />
            )}
            {free && run.reading && (
                <Sheet
                    head={t(
                        'The instructions in the machine',
                        'Tờ hướng dẫn trong máy',
                    )}
                    {...sheet}
                />
            )}
            <DeskPanels game={game} hides={hides} />
        </>
    );
}

export function Clues({ run }: { run: GoodsRun }) {
    const { step, pulled, passed, reports: n } = run.game;
    return (
        <ClueList
            clues={[
                ...(step === 'gate'
                    ? []
                    : [
                          {
                              head: t(
                                  'The sign on the gate',
                                  'Tấm bảng trên cổng',
                              ),
                              ...sign,
                          },
                      ]),
                ...reports.slice(0, n).map(({ item, answer, meaning }) => ({
                    head: item,
                    en: `${answer.join(' ').replace(/^t/, 'T')}.`,
                    vi: meaning,
                })),
                ...pulled.map((id) => ({
                    head: t('Wrong, pulled out', 'Sai, đã kéo ra'),
                    en: itemOf(id).label,
                    vi: itemOf(id).vi,
                })),
                ...passed.map((id) => ({
                    head: t('Fine', 'Đúng nhãn'),
                    en: itemOf(id).label,
                    vi: itemOf(id).vi,
                })),
            ]}
        />
    );
}

export const Ending = ({
    run,
    onAgain,
}: {
    run: GoodsRun;
    onAgain: () => void;
}) => (
    <ResultCard
        known={[
            t(
                'The machines do exactly what their paper says.',
                'Máy làm đúng y theo tờ giấy.',
            ),
            t(
                'The instructions were changed on Monday.',
                'Tờ giấy đã bị sửa từ thứ Hai.',
            ),
        ]}
        open={t('Who changed them?', 'Ai đã sửa?')}
        next={{
            title: t('What comes next', 'Việc tiếp theo'),
            text: t(
                'Put the line in order before the sun comes up. Bolt is on guard now.',
                'Xếp lại dây chuyền trước khi trời sáng. Giờ này Bolt đã đi tuần.',
            ),
        }}
        face={{ who: 'bolt', pose: 'wary' }}
        asks={reports}
        missed={run.game.missed}
        time={run.game.time}
        onAgain={onAgain}
    />
);
