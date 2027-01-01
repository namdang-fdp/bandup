/** Panels over the picture: what to do, what to read, pieces to put together, and why. */
import { Check, CornerDownLeft, X } from 'lucide-react';
import { useLocale } from 'next-intl';
import { useEffect, useEffectEvent, useState, type ReactNode } from 'react';
import { button, plate } from '@/features/town/components/plate';
import { portrait } from '../../../data/cast';
import type { Text } from '../../../data/types';
import type { Game, Run } from '../../../street/chapter';
import { WordBar } from '../../../street/components/word-bar';
import { useFrames } from '../../../street/hooks/use-frames';
import { questionOf, t } from './ask';
import type { Brief, Desk, Face, Verdict } from './desk';

export const useWords = () => {
    const locale = useLocale() === 'en' ? 'en' : 'vi';
    return (text: Text) => text[locale];
};

/** A key for what is on the screen. The keys of the game never come through here while it is covered. */
export function useKey(on: boolean, hear: (code: string) => void) {
    const press = useEffectEvent((event: KeyboardEvent) => {
        // Enter has just sent a sentence: it does not also close what comes of it.
        if (!on || event.repeat || event.defaultPrevented) return;
        if (event.ctrlKey || event.altKey || event.metaKey) return;
        // One press does one thing, also when that puts something new on the screen.
        if (isEnter(event.code)) event.preventDefault();
        hear(event.code);
    });
    useEffect(() => {
        const listen = (event: KeyboardEvent) => press(event);
        window.addEventListener('keydown', listen);
        return () => window.removeEventListener('keydown', listen);
    }, []);
}
const isEnter = (code: string) => code === 'Enter' || code === 'NumpadEnter';
/** The keys of the game must keep working after a click. */
export const keepFocus = (event: React.MouseEvent) => event.preventDefault();

/** Draws again after every event, and when `watch` gives something else. */
export function useRun(
    { street }: Pick<Game, 'street'>,
    watch?: () => string | number | boolean | undefined,
) {
    const [, again] = useState(0);
    const [seen, setSeen] = useState(() => watch?.());
    useEffect(
        () =>
            street.listen((event) => {
                if (event.type === 'step' || event.type === 'near') return;
                again((n) => n + 1);
            }),
        [street],
    );
    useFrames(() => {
        const now = watch?.();
        if (now !== seen) setSeen(now);
    });
}

const Picture = ({ face, size = 'size-20' }: { face: Face; size?: string }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img
        src={portrait(face.who, face.pose)}
        alt=""
        className={`${plate} ${size} shrink-0 bg-[#d9cbe8] object-cover object-top`}
    />
);

function GoOn({ onClick, label }: { onClick: () => void; label: Text }) {
    const words = useWords();
    return (
        <button
            type="button"
            onMouseDown={keepFocus}
            onClick={onClick}
            className={`${button} flex items-center gap-2 bg-[#ba4374] px-6 text-xl text-white`}
        >
            {words(label)}
            <CornerDownLeft aria-hidden className="size-5" />
            <span className="text-sm opacity-85">Enter</span>
        </button>
    );
}

function BriefCard({ brief, onDone }: { brief: Brief; onDone: () => void }) {
    const words = useWords();
    const { title, found, why, steps } = brief;
    return (
        <div className="absolute inset-0 z-30 grid place-items-center bg-[#1c1236]/35 p-6">
            <section
                role="dialog"
                aria-label={words(title)}
                data-written
                className={`${plate} animate-enter grid max-h-full w-full max-w-2xl gap-4 overflow-auto bg-[#fff4e6] p-7 text-[#351d2d]`}
            >
                <h2 className="text-3xl">{words(title)}</h2>
                {found && (
                    <p className="rounded-md bg-[#bfe5df] px-3 py-2 text-lg leading-snug font-semibold">
                        <span className="block text-base text-[#1d7a72]">
                            {words(t('Found out', 'Vừa biết được'))}
                        </span>
                        {words(found)}
                    </p>
                )}
                <p className="text-lg leading-snug font-semibold">
                    <span className="block text-base text-[#ba4374]">
                        {words(t('Why now', 'Vì sao làm việc này'))}
                    </span>
                    {words(why)}
                </p>
                <ol className="grid gap-2.5 text-lg leading-snug font-semibold">
                    {steps.map((step, i) => (
                        <li key={step.en} className="flex gap-3">
                            <span className="grid size-7 shrink-0 place-items-center rounded-full border-2 border-[#351d2d] bg-[#fbd452] text-base">
                                {i + 1}
                            </span>
                            {words(step)}
                        </li>
                    ))}
                </ol>
                <div className="justify-self-center">
                    <GoOn onClick={onDone} label={t('Go!', 'Bắt đầu')} />
                </div>
            </section>
        </div>
    );
}

function Said({ verdict }: { verdict: Verdict }) {
    const { right, head, text, why } = verdict;
    const words = useWords();
    return (
        <div className="grid gap-1.5 leading-snug">
            <p
                className={`flex items-center gap-2 text-xl ${right ? 'text-[#1d7a72]' : 'text-[#c4264a]'}`}
            >
                {right ? (
                    <Check aria-hidden strokeWidth={4} className="size-6" />
                ) : (
                    <X aria-hidden strokeWidth={4} className="size-6" />
                )}
                {words(
                    head ??
                        (right
                            ? t('Right!', 'Đúng rồi!')
                            : t('Not yet', 'Chưa đúng')),
                )}
            </p>
            {text && (
                <p lang="en" className="text-xl">
                    {text.en}
                    {text.vi && (
                        <span
                            lang="vi"
                            className="mt-0.5 block text-lg font-medium"
                        >
                            {text.vi}
                        </span>
                    )}
                </p>
            )}
            <p lang="vi" className="text-lg font-semibold">
                <span className="text-[#ba4374]">Vì sao: </span>
                {why}
            </p>
        </div>
    );
}

/** At the side while you go on, or in the middle until Enter. */
function VerdictCard({
    verdict,
    onDone,
}: {
    verdict: Verdict;
    onDone: () => void;
}) {
    const { waits, right, face, aside } = verdict;
    if (!waits)
        return (
            <section
                role="status"
                data-written
                className={`${plate} animate-enter absolute top-60 ${aside ? 'right-4' : 'left-4'} z-20 grid w-[21rem] gap-2 p-4 text-[#351d2d] ${right ? 'bg-[#e3f6ee]' : 'bg-[#ffe3e0]'}`}
            >
                {face && (
                    <div
                        className={`absolute -bottom-4 ${aside ? '-left-3' : '-right-3'}`}
                    >
                        <Picture face={face} size="size-16" />
                    </div>
                )}
                <Said verdict={verdict} />
                {face && <div className="h-8" />}
            </section>
        );
    return (
        <section
            role="status"
            data-written
            className={`${plate} animate-enter absolute bottom-4 left-1/2 z-20 flex w-[min(54rem,calc(100%-2rem))] -translate-x-1/2 items-center gap-5 bg-[#fff4e6] p-5 text-[#351d2d]`}
        >
            {face && <Picture face={face} size="size-28" />}
            <div className="flex-1">
                <Said verdict={verdict} />
            </div>
            <GoOn onClick={onDone} label={t('Go on', 'Tiếp tục')} />
        </section>
    );
}

type WithDesk = Run & { desk: Desk };

/** Everything the desk shows. Put it into the `Hud` of a chapter. */
export function DeskPanels<R extends WithDesk>({
    game,
    hides,
}: {
    game: Game<R>;
    hides: boolean;
}) {
    const { run, sound } = game;
    const { desk } = run;
    useRun(game);
    const reads = desk.reads;
    function next() {
        sound.effect('tap');
        desk.next();
    }
    useKey(!hides && reads, (code) => {
        if (isEnter(code)) next();
    });
    const { brief, verdict, ask } = desk;
    return (
        <>
            {brief && !hides && <BriefCard brief={brief} onDone={next} />}
            {!brief && verdict && !hides && (
                <VerdictCard key={verdict.n} verdict={verdict} onDone={next} />
            )}
            {ask && (
                <WordBar
                    key={ask.id}
                    question={questionOf(ask)}
                    covered={hides}
                    onPick={() => sound.effect('tap')}
                    onAsk={desk.answer}
                    limit={() => desk.limit}
                />
            )}
        </>
    );
}

/** A label, a sign or a sheet, large, over the picture. Its meaning comes when `vi` is given. */
export function Sheet({
    head,
    en,
    vi,
    tone = 'bg-[#fffaf0]',
    wide,
    children,
}: {
    head: Text;
    en: string;
    vi?: string;
    tone?: string;
    wide?: boolean;
    children?: ReactNode;
}) {
    const words = useWords();
    return (
        <section
            data-written
            aria-label={words(head)}
            className={`animate-enter absolute top-24 left-1/2 z-10 grid ${wide ? 'w-[min(56rem,calc(100%-2rem))]' : 'w-[min(38rem,calc(100%-2rem))]'} -translate-x-1/2 gap-1 rounded-sm border-2 border-[#351d2d] px-5 py-3 text-center text-[#351d2d] shadow-[0_5px_0_#351d2d] ${tone}`}
        >
            <h3 className="text-base font-bold text-[#ba4374]">
                {words(head)}
            </h3>
            <p lang="en" className="text-2xl leading-snug font-bold">
                {en}
            </p>
            {vi && (
                <p lang="vi" className="text-lg leading-snug font-semibold">
                    {vi}
                </p>
            )}
            {children}
        </section>
    );
}
