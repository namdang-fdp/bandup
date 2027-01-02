import { Storage } from 'expo-sqlite/kv-store';
import { useEffect, useMemo } from 'react';
import { AppState } from 'react-native';
import { useSession } from '~/features/identity/hooks';
import { queries } from '~/lib/api/queries';
import { useStore } from '~/lib/store';
import { saveAnswers, type Attempt } from './api';
import { createDrafts, type Drafts } from './drafts';
import { attemptKey, attemptsKey } from './keys';
import { blank, savedAnswers, type Answer } from './questions';

/**
 * One for each attempt for as long as the app runs. Two at once could send an older answer after a
 * newer one.
 */
const opened = new Map<string, Drafts>();

function draftsOf(userId: string, attemptId: string) {
    const key = `${userId}.${attemptId}`;
    const known = opened.get(key);
    if (known) return known;
    const queryKey = attemptKey(attemptId);
    const drafts = createDrafts({
        userId,
        attemptId,
        storage: {
            keys: () => Storage.getAllKeysSync(),
            get: (key) => Storage.getItemSync(key),
            set: (key, value) => Storage.setItemSync(key, value),
            remove: (key) => void Storage.removeItemSync(key),
        },
        send: (answers) => saveAnswers(attemptId, answers),
        onSaved(attempt) {
            // A read that started earlier may not know these answers.
            void queries.cancelQueries({ queryKey });
            queries.setQueryData<Attempt>(queryKey, attempt);
        },
        onClosed() {
            void queries.invalidateQueries({ queryKey });
            void queries.invalidateQueries({ queryKey: attemptsKey });
        },
    });
    opened.set(key, drafts);
    return drafts;
}

/** The answers of an open attempt: what the server has, and over it what is still on this phone. */
export function useDrafts(attempt: Attempt) {
    const userId = useSession().data!.id;
    const drafts = draftsOf(userId, attempt.id);
    const saving = useStore(drafts.store);
    useEffect(() => {
        void drafts.open();
        const listener = AppState.addEventListener('change', (state) => {
            // Back in the app counts as asking again. Leaving it may be the last chance to send.
            if (state === 'active') void drafts.open();
            else if (state === 'background') void drafts.close();
        });
        return () => {
            listener.remove();
            void drafts.close();
        };
    }, [drafts]);
    const stored = useMemo(() => savedAnswers(attempt), [attempt]);
    const answers = useMemo(
        () => new Map([...stored, ...saving.pending]),
        [stored, saving.pending],
    );
    return {
        ...saving,
        answers,
        stored,
        change(id: string, patch: Partial<Answer>) {
            const now = drafts.store.get().pending.get(id) ?? stored.get(id);
            drafts.change(id, { ...blank, ...now, ...patch });
        },
        flush: drafts.flush,
        retry: drafts.flush,
        clear: drafts.clear,
    };
}
export type Saving = ReturnType<typeof useDrafts>;
