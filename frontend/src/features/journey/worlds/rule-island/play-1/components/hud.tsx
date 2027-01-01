import { Check, Eye, Pencil, TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { plate } from '@/features/town/components/plate';
import type { Text } from '../../../../data/types';
import { Key } from '../../../../street/components/key';
import { Pin } from '../../../../street/components/pin';
import type { HudProps } from '../../../../street/chapter';
import { useFrames } from '../../../../street/hooks/use-frames';
import { KeySign, KeySigns, Panels, useKeys } from '../../place/panels';
import { useText } from '../../place/text';
import { rules, short } from '../data/talk';
import type { WalkRun } from '../engine/run';
import type { Look } from '../logic/watch';

const words = {
    back: { en: 'Walk backwards', vi: 'Đi lùi' },
    on: { en: 'on', vi: 'đang bật' },
    off: { en: 'off', vi: 'đang tắt' },
    writes: { en: 'He writes', vi: 'Đang ghi sổ' },
    warns: { en: 'Careful!', vi: 'Coi chừng!' },
    looks: { en: 'He looks!', vi: 'Đang nhìn!' },
    hops: { en: 'hops', vi: 'cái nữa' },
    rules: { en: 'The rules of today', vi: 'Luật hôm nay' },
} satisfies Record<string, Text>;
const SIGNS: Record<Look, { icon: typeof Eye; color: string }> = {
    writes: { icon: Pencil, color: 'bg-[#c9f0cf]' },
    warns: { icon: TriangleAlert, color: 'bg-[#fbd452]' },
    looks: { icon: Eye, color: 'bg-[#ff9d8f]' },
};

/** What the run tells in every frame, without drawing in every frame. */
function useNow(run: WalkRun) {
    const read = () => ({
        back: run.back,
        look: run.watched ? run.eyes.look : undefined,
        hops: run.hops,
        listed: run.listed,
        turns:
            run.game.stage !== 'ask' && run.game.stage !== 'done' && !run.busy,
    });
    const [now, setNow] = useState(read);
    useFrames(() => {
        const next = read();
        if (
            (Object.keys(next) as (keyof typeof next)[]).some(
                (key) => next[key] !== now[key],
            )
        )
            setNow(next);
    });
    return now;
}

export function Hud(props: HudProps<WalkRun>) {
    const { game, covered, off } = props;
    const { run, street } = game;
    const text = useText();
    const now = useNow(run);
    useKeys(covered || off, (code) => {
        if (code === 'KeyQ') run.turn();
    });
    const Sign = now.look && SIGNS[now.look].icon;
    return (
        <Panels {...props}>
            {now.look && Sign && (
                <Pin street={street} at={() => ({ ...run.kien, y: 1.72 })}>
                    <span
                        data-look={now.look}
                        className={`${plate} flex items-center gap-1.5 px-2.5 py-1.5 text-base ${SIGNS[now.look].color}`}
                    >
                        <Sign aria-hidden className="size-5" />{' '}
                        {text(words[now.look])}
                    </span>
                </Pin>
            )}
            {now.hops !== undefined && (
                <Pin street={street} at={() => ({ ...run.you, y: 2 })}>
                    <span
                        className={`${plate} flex items-center gap-2 bg-[#fbd452] px-3 py-2 text-xl`}
                    >
                        <Key>Space</Key> {now.hops} {text(words.hops)}
                    </span>
                </Pin>
            )}
            {now.turns && (
                <KeySigns>
                    {now.listed > 0 && (
                        <ul
                            data-written
                            aria-label={text(words.rules)}
                            className={`${plate} grid gap-1.5 bg-[#fff4e6] px-3 py-2.5 text-base leading-tight font-semibold text-[#351d2d]`}
                        >
                            {rules.slice(0, now.listed).map(({ id }) => (
                                <li
                                    key={id}
                                    className="flex items-center gap-2"
                                >
                                    <Check
                                        aria-hidden
                                        className="size-4 text-[#1d7a72]"
                                    />
                                    {text(short[id])}
                                </li>
                            ))}
                        </ul>
                    )}
                    <KeySign k="Q" on={now.back}>
                        {text(words.back)}:{' '}
                        {text(now.back ? words.on : words.off)}
                    </KeySign>
                </KeySigns>
            )}
        </Panels>
    );
}
