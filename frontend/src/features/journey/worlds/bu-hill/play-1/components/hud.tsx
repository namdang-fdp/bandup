import { plate } from '@/features/town/components/plate';
import type { HudProps } from '../../../../street/chapter';
import { AskBar, Reason, useHud, useText } from '../../place/panels';
import { Strip } from '../../place/strip';
import { itemOf, names } from '../data/talk';
import type { HillRun } from '../engine/run';
import { hasLooked } from '../logic/game';

export function Hud({ game, covered, off }: HudProps<HillRun>) {
    const { street, run } = game;
    useHud(street);
    const say = useText();
    if (off) return null;
    const { carry, told, end } = run.game;
    const item = carry && itemOf(carry);
    const asks = !!run.asker.now;
    return (
        <>
            {hasLooked(run.game) && !covered && (
                <Strip
                    you={() => run.walk.you.x}
                    rain={() => run.rain}
                    label={
                        run.held
                            ? {
                                  en: 'A cover holds the rain back',
                                  vi: 'Có người giữ bạt, mưa đứng lại',
                              }
                            : run.rain === undefined
                              ? {
                                    en: 'You are the pink dot',
                                    vi: 'Chấm hồng là Bu',
                                }
                              : end !== 'no'
                                ? {
                                      en: 'It is almost over',
                                      vi: 'Mưa sắp tạnh rồi',
                                  }
                                : {
                                      en: 'The rain is climbing',
                                      vi: 'Mưa đang leo dốc',
                                  }
                    }
                />
            )}
            {item &&
                told.includes(item.id) &&
                !covered &&
                !asks &&
                end === 'no' && (
                    <div
                        data-written
                        className={`${plate} pointer-events-none absolute top-44 left-4 z-10 w-63 bg-white px-3 py-2.5 leading-snug text-[#351d2d]`}
                    >
                        <p className="text-base text-[#ba4374]">
                            {item.owner === 'bu'
                                ? say({ en: 'Bu remembers', vi: 'Bu nhớ ra' })
                                : say({
                                      en: `${names[item.owner].en} said`,
                                      vi: `${names[item.owner].vi} dặn`.replace(
                                          /^./,
                                          (c) => c.toUpperCase(),
                                      ),
                                  })}
                        </p>
                        <p lang="en" className="text-lg">
                            {item.place.en}
                        </p>
                    </div>
                )}
            <AskBar game={game as never} covered={covered} />
            {!covered && <Reason note={run.notes.now} high={asks} />}
        </>
    );
}
