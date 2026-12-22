'use client';
import {
    createContext,
    useContext,
    useEffect,
    useRef,
    useState,
    useSyncExternalStore,
    type ReactNode,
} from 'react';
import { useTranslations } from 'next-intl';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useChangeLocale } from '../hooks/use-change-locale';
import { useSession, useProfile } from '../hooks/use-identity';
import { auth } from '../api/auth';
import { ApiError } from '@/lib/api/errors';
import { writeLocaleCookie } from '@/i18n/locale';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import type { Session } from '../api/identity';

export type ProfileDraft = {
    name: string;
    exam: '' | 'VSTEP' | 'IELTS';
    level: string;
    date: string;
    zone: string;
    explanation: string;
};
const Context = createContext<{
    profile: ProfileDraft;
    session: Session;
} | null>(null);
const subscribe = () => () => {};
export function IdentityShell({ children }: { children: ReactNode }) {
    const ready = useSyncExternalStore(
        subscribe,
        () => true,
        () => false,
    );
    useEffect(() => {
        try {
            localStorage.removeItem('user');
        } catch {
            /* Storage disabled */
        }
    }, []);
    return (
        <div className="identity">
            <div className="identity-page" inert={!ready}>
                {children}
            </div>
        </div>
    );
}
export function endSession() {
    writeLocaleCookie(null);
    if (typeof BroadcastChannel !== 'undefined') {
        const channel = new BroadcastChannel('bandup.session');
        channel.postMessage('ended');
        channel.close();
    }
    location.replace('/auth/login');
}
export function useIdentity() {
    const current = useContext(Context);
    const { locale, changeLocale } = useChangeLocale(!!current);
    const t = useTranslations('identity');
    const message = useErrorMessage();
    const queries = useQueryClient();
    async function signOut() {
        try {
            await auth('sign-out');
            queries.clear();
            endSession();
        } catch (error) {
            toast.error(message(error));
        }
    }
    return {
        t,
        locale,
        setLocale: changeLocale,
        signOut,
        session: current?.session,
        profile: current?.profile,
    };
}

export function useAction() {
    const [pending, setPending] = useState(false);
    const [error, setError] = useState('');
    const message = useErrorMessage();
    const t = useTranslations('identity');
    const client = useQueryClient();
    const account = useContext(Context);
    const lock = useRef(false);
    const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    useEffect(() => () => clearTimeout(timer.current), []);
    async function run(action: () => Promise<void>) {
        if (lock.current) return;
        lock.current = true;
        setPending(true);
        setError('');
        let wait = 0;
        try {
            await action();
        } catch (e) {
            if (e instanceof ApiError && e.status === 429)
                wait = e.retryAfter ?? 60;
            if (account && e instanceof ApiError && e.status === 401) {
                // A rejected password or OTP does not necessarily mean the session ended.
                await client.invalidateQueries({ queryKey: ['session'] });
            }
            setError(
                e instanceof ApiError && e.status === 401
                    ? t('invalidProof')
                    : message(e),
            );
        } finally {
            const release = () => {
                lock.current = false;
                setPending(false);
            };
            if (wait) timer.current = setTimeout(release, wait * 1000);
            else release();
        }
    }
    return {
        pending,
        run,
        error,
        reset: () => setError(''),
        feedback: error ? (
            <p role="alert">{error}</p>
        ) : pending ? (
            <p role="status">{t('waiting')}</p>
        ) : null,
    };
}
export function Protected({ children }: { children: ReactNode }) {
    const { data, error, refetch } = useSession();
    const message = useErrorMessage();
    useEffect(() => {
        if (data === null) {
            writeLocaleCookie(null);
            location.replace('/auth/login');
            return;
        }
        const refresh = () => void refetch();
        window.addEventListener('pageshow', refresh);
        const channel =
            typeof BroadcastChannel !== 'undefined'
                ? new BroadcastChannel('bandup.session')
                : null;
        if (channel) channel.onmessage = refresh;
        return () => {
            channel?.close();
            window.removeEventListener('pageshow', refresh);
        };
    }, [data, refetch]);
    if (error) return <p role="alert">{message(error)}</p>;
    if (!data) return null;
    return (
        <Loaded session={data} key={data.id}>
            {children}
        </Loaded>
    );
}
function Loaded({
    session,
    children,
}: {
    session: Session;
    children: ReactNode;
}) {
    const { data, error } = useProfile();
    const message = useErrorMessage();
    if (error) return <p role="alert">{message(error)}</p>;
    if (!data) return null;
    const profile: ProfileDraft = {
        name: data.displayName,
        exam: data.targetExam ?? '',
        level: data.targetLevel ?? '',
        date: data.examDate ?? '',
        zone: data.timezone,
        explanation: data.explanationLocale,
    };
    return (
        <Context.Provider value={{ session, profile }}>
            {children}
        </Context.Provider>
    );
}
export function useAccount() {
    const state = useIdentity();
    if (!state.profile || !state.session)
        throw Error('Missing account context');
    return { ...state, profile: state.profile, session: state.session };
}
