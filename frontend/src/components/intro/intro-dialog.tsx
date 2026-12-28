'use client';

import { useTranslations } from 'next-intl';
import { useState, type ComponentType } from 'react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogTitle,
} from '@/components/ui/dialog';
import type { Feature } from '@/lib/control/use-pulse';
import { cn } from '@/lib/utils';
import type { IntroName } from './intro';
import { Library, Match, Paste } from './scenes/decks';
import { Again, Swaps, Up } from './scenes/ideas';
import { Divisions, Race, Xp } from './scenes/league';
import { Dictation, Shadowing } from './scenes/listening';
import { Level, Whole } from './scenes/mock-exam';
import { Answer, Essay, Sure } from './scenes/practice';
import { Both, Curve } from './scenes/review';
import { Plans, Together, Views } from './scenes/rooms';
import s from './scenes/scenes.module.css';
import { Better, Examiner, Places } from './scenes/speaking';

type Page = {
    /** Its title and text in the messages. */
    name: string;
    /** The colour behind it. */
    tone: string;
    Scene: ComponentType;
    /** Not shown to whom this is closed. */
    needs?: Feature;
};

const pages: Record<IntroName, Page[]> = {
    PRACTICE: [
        { name: 'answer', tone: s.mint, Scene: Answer },
        { name: 'sure', tone: s.pink, Scene: Sure },
        {
            name: 'essay',
            tone: s.peach,
            Scene: Essay,
            needs: 'WRITING_GRADING',
        },
    ],
    MOCK_EXAM: [
        { name: 'whole', tone: s.ink, Scene: Whole },
        { name: 'level', tone: s.yel, Scene: Level },
    ],
    LISTENING: [
        { name: 'dictation', tone: s.blue, Scene: Dictation },
        {
            name: 'shadowing',
            tone: s.lil,
            Scene: Shadowing,
            needs: 'SHADOWING',
        },
    ],
    SPEAKING: [
        { name: 'examiner', tone: s.full, Scene: Examiner },
        { name: 'places', tone: s.full, Scene: Places },
        { name: 'better', tone: s.lil, Scene: Better },
    ],
    REVIEW: [
        { name: 'curve', tone: s.ink, Scene: Curve },
        { name: 'both', tone: s.pink, Scene: Both },
    ],
    DECKS: [
        { name: 'library', tone: s.cream, Scene: Library },
        { name: 'match', tone: s.blue, Scene: Match },
        { name: 'paste', tone: s.mint, Scene: Paste },
    ],
    IDEAS: [
        { name: 'swap', tone: s.yel, Scene: Swaps },
        { name: 'up', tone: s.lil, Scene: Up },
        { name: 'again', tone: s.mint, Scene: Again },
    ],
    ROOMS: [
        { name: 'together', tone: s.full, Scene: Together },
        { name: 'places', tone: s.full, Scene: Views },
        { name: 'plans', tone: s.ink, Scene: Plans },
    ],
    LEAGUE: [
        { name: 'race', tone: s.yel, Scene: Race },
        { name: 'divisions', tone: s.ink, Scene: Divisions },
        { name: 'xp', tone: s.peach, Scene: Xp },
    ],
};

/** Moving pictures of what a feature gives, a few at most. */
export function IntroDialog({
    name,
    features,
    open,
    onClose,
    onCloseAutoFocus,
}: {
    name: IntroName;
    /** What is open to this person. */
    features: string[];
    open: boolean;
    onClose: () => void;
    onCloseAutoFocus: (event: Event) => void;
}) {
    const t = useTranslations('intro');
    const [index, show] = useState(0);
    const shown = pages[name].filter(
        ({ needs }) => !needs || features.includes(needs),
    );
    const page = shown[index];
    const last = index === shown.length - 1;
    const key = `${name}.${page.name}` as 'PRACTICE.answer';
    const calls = page.name !== 'together' || features.includes('CALLS');
    return (
        <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
            <DialogContent
                closeLabel={t('close')}
                // On a phone it would cover the picture, and the buttons below close as well.
                className="gap-0 p-0 sm:max-w-[55rem] sm:p-0 [&>[data-slot=dialog-close]]:bg-white [&>[data-slot=dialog-close]]:opacity-90 max-sm:[&>[data-slot=dialog-close]]:hidden"
                onCloseAutoFocus={onCloseAutoFocus}
            >
                <div className="@container min-w-0">
                    <div
                        key={page.name}
                        aria-hidden
                        className={cn(s.sg, page.tone)}
                    >
                        <div className={s.in0}>
                            <page.Scene />
                        </div>
                    </div>
                    <div className="grid min-h-52 content-between gap-5 p-5 sm:min-h-32 sm:grid-cols-[1fr_auto] sm:px-7 sm:py-6">
                        <div
                            aria-live="polite"
                            aria-atomic
                            className="grid gap-1"
                        >
                            <span className="sr-only">
                                {t('picture', {
                                    number: index + 1,
                                    count: shown.length,
                                })}
                            </span>
                            <DialogTitle className="pr-0 text-[1.625rem] leading-tight text-balance">
                                {t(`${key}.title`)}
                            </DialogTitle>
                            <DialogDescription className="max-w-[52ch] text-base text-pretty">
                                {calls
                                    ? t(`${key}.text`)
                                    : t('ROOMS.together.textNoCalls')}
                            </DialogDescription>
                        </div>
                        <div className="flex items-center justify-between gap-3 sm:flex-col sm:items-end">
                            <div className="-mx-1 flex">
                                {shown.map((item, dot) => (
                                    <button
                                        key={item.name}
                                        type="button"
                                        aria-label={t('picture', {
                                            number: dot + 1,
                                            count: shown.length,
                                        })}
                                        aria-current={dot === index}
                                        className="group focus-visible:ring-ring/50 grid h-6 min-w-6 place-items-center rounded-full px-1 outline-none focus-visible:ring-[3px]"
                                        onClick={() => show(dot)}
                                    >
                                        <span className="bg-input group-aria-[current=true]:bg-primary block h-2.5 w-2.5 rounded-full transition-[width] group-aria-[current=true]:w-7 motion-reduce:transition-none" />
                                    </button>
                                ))}
                            </div>
                            <div className="flex gap-1">
                                {!last && (
                                    <Button variant="ghost" onClick={onClose}>
                                        {t('skip')}
                                    </Button>
                                )}
                                {/* First in line for the focus, and it stays while the pictures change. */}
                                <Button
                                    autoFocus
                                    onClick={() =>
                                        last ? onClose() : show(index + 1)
                                    }
                                >
                                    {t(last ? 'start' : 'next')}
                                </Button>
                            </div>
                        </div>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}
