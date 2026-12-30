import { Bell, BellRing, Ticket } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { FormError } from '@/components/form-error';
import { Button } from '@/components/ui/button';
import { useMyPlan } from '@/lib/billing/use-my-plan';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import type { Session, Turn } from '../api/speaking';
import { clockText } from '../hooks/use-seconds';
import { AlleyLink } from '../components/alley-link';
import { useCancelSession } from '../hooks/use-sessions';
import { usePreferences } from '../utils/preferences';
import { folderOf } from '../utils/rooms';
import { askToAlert, canAlert } from './chime';
import type { Place } from './use-place';
import {
    forgetOut,
    useQueueAgain,
    useSecondsLeft,
    type Exit,
} from './use-turn';

/** In front of the room while every place is taken. */
export function WaitingRoom({
    session,
    place,
    exit,
    exam,
}: {
    session: Session;
    place: Place;
    /** Where to go without a place. */
    exit: string;
    /** The mock exam, which opens its next session by itself. */
    exam?: string;
}) {
    const t = useTranslations('speaking.queue');
    const message = useErrorMessage();
    const { turn, out, asking, error } = place;
    const called = turn?.state === 'CALLED';
    return (
        <main className="relative grid min-h-svh place-items-center overflow-clip bg-[#d9cdbf] p-4">
            <Image
                src={`${folderOf(session.room)}/still.webp`}
                alt=""
                fill
                priority
                sizes="100vw"
                className="scale-105 object-cover blur-md"
            />
            <div aria-hidden className="absolute inset-0 bg-[#351d2d]/35" />
            <div className="bg-card relative grid w-full max-w-md justify-items-center gap-4 rounded-3xl p-7 text-center shadow-lg">
                {/* A place that moves is read out, a clock is not. */}
                <p role="status" className="sr-only">
                    {out
                        ? ''
                        : called
                          ? t('calledTitle')
                          : turn
                            ? t('placeAndWait', {
                                  place: turn.place,
                                  minutes: turn.minutes,
                              })
                            : ''}
                </p>
                {out ? (
                    <Out reason={out} session={session} exam={exam} />
                ) : called ? (
                    <Called turn={turn} onEnter={place.enter} />
                ) : turn ? (
                    <Waiting turn={turn} place={place} />
                ) : asking ? (
                    <p className="text-muted-foreground py-8 font-semibold">
                        {t('asking')}
                    </p>
                ) : (
                    <>
                        {error && <FormError>{message(error)}</FormError>}
                        <Button onClick={() => place.ask(false)}>
                            {t('retry')}
                        </Button>
                    </>
                )}
                {!out && <Leave session={session} exit={exit} />}
            </div>
        </main>
    );
}

function Waiting({ turn, place }: { turn: Turn; place: Place }) {
    const t = useTranslations('speaking.queue');
    const message = useErrorMessage();
    const { data: plan } = useMyPlan();
    const { headStartMinutes, passUsed, passesLeft, missed } = turn;
    // Nobody goes past the head, so the second has nothing to win.
    const passHelps = !passUsed && passesLeft > 0 && turn.place > 2;
    return (
        <>
            <h1 className="text-4xl">{t('place', { place: turn.place })}</h1>
            <p className="text-xl font-bold">
                {t('wait', { minutes: turn.minutes })}
            </p>
            {missed > 0 && (
                <p className="text-destructive font-bold text-pretty">
                    {t('missed')}
                </p>
            )}
            {headStartMinutes > 0 ? (
                <p className="text-muted-foreground font-semibold">
                    {t(passUsed ? 'aheadWithPass' : 'ahead', {
                        plan: plan?.planName ?? '',
                        minutes: headStartMinutes,
                    })}
                </p>
            ) : (
                <Link
                    href="/account/plan"
                    className="text-brand-text font-bold underline"
                >
                    {t('plansFirst')}
                </Link>
            )}
            {place.error && <FormError>{message(place.error)}</FormError>}
            <div className="grid w-full gap-2">
                {passHelps && (
                    <Button
                        size="lg"
                        disabled={place.busy}
                        onClick={() => place.ask(true)}
                    >
                        <Ticket aria-hidden className="size-5" />
                        {t('usePass', { count: passesLeft })}
                    </Button>
                )}
                <Alerts />
                <AlleyLink size="lg">{t('alley')}</AlleyLink>
            </div>
            <p className="text-muted-foreground text-sm font-semibold text-pretty">
                {t('goOn')}
            </p>
        </>
    );
}

function Alerts() {
    const t = useTranslations('speaking.queue');
    const { alerts, prefer } = usePreferences();
    const [refused, setRefused] = useState(false);
    if (!canAlert()) return null;
    if (alerts && Notification.permission === 'granted')
        return (
            <p className="text-muted-foreground flex items-center justify-center gap-2 py-2 font-bold">
                <BellRing aria-hidden className="size-5" />
                {t('alertsOn')}
            </p>
        );
    return (
        <>
            <Button
                size="lg"
                variant="outline"
                onClick={async () => {
                    const granted = await askToAlert();
                    prefer({ alerts: granted });
                    setRefused(!granted);
                }}
            >
                <Bell aria-hidden className="size-5" />
                {t('alert')}
            </Button>
            {refused && (
                <p role="alert" className="text-sm font-semibold text-pretty">
                    {t('alertsRefused')}
                </p>
            )}
        </>
    );
}

function Called({ turn, onEnter }: { turn: Turn; onEnter: () => void }) {
    const t = useTranslations('speaking.queue');
    const seconds = useSecondsLeft(turn.calledUntil);
    return (
        <>
            <h1 className="text-4xl">{t('calledTitle')}</h1>
            <p
                role="timer"
                className="font-mono text-3xl font-bold tabular-nums"
            >
                {clockText(seconds)}
            </p>
            <Button size="lg" autoFocus className="w-full" onClick={onEnter}>
                {t('enter')}
            </Button>
            <p className="text-muted-foreground text-sm font-semibold text-pretty">
                {t(turn.missed ? 'lastCall' : 'firstCall')}
            </p>
        </>
    );
}

const Leave = ({ session, exit }: { session: Session; exit: string }) => {
    const t = useTranslations('speaking.queue');
    const router = useRouter();
    const cancel = useCancelSession();
    return (
        <Button
            variant="ghost"
            disabled={cancel.isPending}
            onClick={() =>
                cancel.mutate(session.id, {
                    onSuccess: () => router.push(exit),
                })
            }
        >
            {t('leave')}
        </Button>
    );
};

function Out({
    reason,
    session,
    exam,
}: {
    reason: Exit;
    session: Session;
    exam?: string;
}): ReactNode {
    const t = useTranslations('speaking.queue');
    const message = useErrorMessage();
    const again = useQueueAgain();
    return (
        <>
            <h1 className="text-3xl">{t('outTitle')}</h1>
            <p role="alert" className="font-semibold text-pretty">
                {t(`out.${reason}`)}
            </p>
            {again.error && <FormError>{message(again.error)}</FormError>}
            {reason !== 'CLOSED' &&
                (exam ? (
                    <Button size="lg" asChild onClick={forgetOut}>
                        <Link href={exam}>{t('again')}</Link>
                    </Button>
                ) : (
                    <Button
                        size="lg"
                        disabled={again.isPending}
                        onClick={() => again.mutate(session.id)}
                    >
                        {t('again')}
                    </Button>
                ))}
            <Button variant="ghost" asChild onClick={forgetOut}>
                <Link href={exam ?? '/speaking'}>{t('back')}</Link>
            </Button>
        </>
    );
}
