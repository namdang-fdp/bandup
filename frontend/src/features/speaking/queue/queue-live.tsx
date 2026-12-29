'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { planKey } from '@/lib/billing/use-my-plan';
import { isAdmin, useOpenAccount } from '@/lib/auth/use-account';
import { useLiveConnection } from '@/lib/live/live';
import type { Frame } from '@/lib/live/live-socket';
import { getSession, type Turn } from '../api/speaking';
import { usePreferences } from '../utils/preferences';
import { alert, chime } from './chime';
import { QueueBar } from './queue-bar';
import {
    forgetOut,
    roomOf,
    turnKey,
    useLastOut,
    useTurn,
    type Exit,
} from './use-turn';

/** A paper with a clock: nothing rings here. */
const isTest = (path: string) => /^\/(attempts|mock-exams)\/[^/]+$/.test(path);

/**
 * Keeps the place in the queue of the speaking room while the learner goes from page to page, and
 * calls them when it is their turn.
 */
export function QueueLive() {
    // The alley has nothing around it that knows who is there.
    const account = useOpenAccount();
    return isAdmin(account?.session) ? null : <Queue />;
}

function Queue() {
    const { data: turn } = useTurn();
    const queries = useQueryClient();
    const last = useRef<Turn>(undefined);
    useEffect(() => {
        const before = last.current;
        last.current = turn ?? undefined;
        if (!before || before.sessionId === turn?.sessionId) return;
        void queries.invalidateQueries({ queryKey: planKey });
        if (turn || useLastOut.getState().out) return;
        // Gone without a word: the line was down when it was said.
        void getSession(before.sessionId).then(
            ({ status, endReason }) => {
                const lost = endReason === 'EXPIRED' || endReason === 'BUSY';
                if (status === 'FAILED' && lost)
                    tellOut(before, endReason === 'BUSY' ? 'BUSY' : 'LOST');
            },
            () => {},
        );
    }, [turn, queries]);
    return (
        <>
            {turn && <Listening key={turn.sessionId} turn={turn} />}
            <QueueBar turn={turn ?? null} />
        </>
    );
}

const tellOut = ({ sessionId, examId }: Turn, reason: Exit) =>
    useLastOut.setState({ out: { sessionId, examId, reason } });

function Listening({ turn }: { turn: Turn }) {
    const queries = useQueryClient();
    useLiveConnection(
        `speaking-queue:${turn.sessionId}`,
        ({ type, topic, reason, data }: Frame) => {
            // Whatever happened while the line was down.
            if (type === 'joined' && topic?.startsWith('speaking-queue:'))
                void queries.invalidateQueries({ queryKey: turnKey });
            if (type !== 'speaking-queue') return;
            const next = data as Turn | { sessionId: string; state: 'OUT' };
            if (next.state !== 'OUT') {
                forgetOut();
                void queries.cancelQueries({ queryKey: turnKey });
                return queries.setQueryData(turnKey, next);
            }
            if (next.sessionId !== turn.sessionId) return;
            if (reason !== 'ENTERED' && reason !== 'LEFT')
                tellOut(turn, reason as Exit);
            void queries.cancelQueries({ queryKey: turnKey });
            queries.setQueryData(turnKey, null);
        },
    );
    useCall(turn);
    return null;
}

/** Rings once for each call. */
function useCall(turn: Turn) {
    const t = useTranslations('speaking.queue');
    const router = useRouter();
    const path = usePathname();
    const quiet = isTest(path);
    const called = turn.state === 'CALLED';
    const href = roomOf(turn);
    // Whoever gets a place at once is on their way already.
    const waited = useRef(false);
    useEffect(() => {
        if (!called) waited.current = true;
    }, [called]);
    useEffect(() => {
        if (!called || !waited.current || quiet) return;
        waited.current = false;
        chime();
        if (usePreferences.getState().alerts)
            alert(t('calledTitle'), t('calledAlert'), () => router.push(href));
    }, [called, quiet, t, router, href]);
    useEffect(() => {
        if (!called || quiet) return;
        const title = document.title;
        const mine = `● ${t('calledTitle')}`;
        document.title = mine;
        return () => {
            if (document.title === mine) document.title = title;
        };
    }, [called, quiet, t, path]);
}
