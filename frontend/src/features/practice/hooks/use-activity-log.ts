import { useLocale } from 'next-intl';
import {
    useEffect,
    useEffectEvent,
    useMemo,
    useRef,
    useState,
    type SyntheticEvent,
} from 'react';
import { useAccount } from '@/lib/auth/use-account';
import type { Paper, PaperSection } from '../api/attempts';
import { activityLog, rememberSending, sendKept } from '../utils/activity';
import { cleanText, type Answer } from '../utils/pending-answers';
import { questionsOf } from '../utils/questions';
import { version } from '../../../../package.json';

const typingEndsMs = 2_000;
const draftEveryMs = 10_000;
const pauseMs = 5_000;
/** Dragging the slider seeks many times. */
const seekEndsMs = 500;

type Timer = ReturnType<typeof setTimeout>;
type Given = Pick<Answer, 'choices' | 'text'>;
const given = (answer?: Given): Given => ({
    choices: answer?.choices ?? [],
    text: cleanText(answer?.text ?? ''),
});
/** Tenths of a second are enough. */
const seconds = (time: number) => Math.round(time * 10) / 10;

function device() {
    if (!matchMedia('(pointer: coarse)').matches) return 'desktop';
    return Math.min(screen.width, screen.height) < 600 ? 'phone' : 'tablet';
}

/** What happens at the questions: typing is told once it rests, drafts now and then. */
function answerLog(
    { record }: Pick<ReturnType<typeof activityLog>, 'record'>,
    paper: Paper,
) {
    const places = new Map(
        paper.sections.flatMap((section) =>
            questionsOf(section).map(({ id }) => [
                id,
                {
                    place: { sectionId: section.id, questionId: id },
                    written: section.skill === 'WRITING',
                },
            ]),
        ),
    );
    let viewed: string | undefined;
    let typing: { id: string; from: Given; to: Given } | undefined;
    let typed: Timer;
    const drafts = new Map<
        string,
        { text: string; saved?: string; savedAt: number; keyAt: number }
    >();
    let drafted: Timer;

    function settleTyping() {
        clearTimeout(typed);
        if (!typing) return;
        const { id, from, to } = typing;
        typing = undefined;
        if (from.text !== to.text)
            record('ANSWER_CHANGE', places.get(id)!.place, { from, to });
    }
    function saveDrafts() {
        clearTimeout(drafted);
        for (const [id, draft] of drafts) {
            if (draft.saved === draft.text) continue;
            draft.saved = draft.text;
            draft.savedAt = Date.now();
            record('WRITING_DRAFT', places.get(id)!.place, {
                text: draft.text,
            });
        }
    }
    function write(id: string, text: string) {
        const now = Date.now();
        const old = drafts.get(id);
        if (old && now - old.keyAt >= pauseMs)
            record('WRITING_PAUSE', places.get(id)!.place, {
                ms: now - old.keyAt,
            });
        // The first draft waits as long as the others do.
        const draft = { savedAt: now, ...old, text, keyAt: now };
        drafts.set(id, draft);
        clearTimeout(drafted);
        drafted = setTimeout(
            saveDrafts,
            Math.max(0, draft.savedAt + draftEveryMs - now),
        );
    }
    return {
        view(id: string, via: 'FOCUS' | 'BAR') {
            if (id === viewed) return;
            settleTyping();
            viewed = id;
            record('QUESTION_VIEW', places.get(id)!.place, { via });
        },
        change(id: string, before: Answer | undefined, patch: Partial<Answer>) {
            const { place, written } = places.get(id)!;
            if (patch.markedForReview !== undefined)
                record('QUESTION_FLAG', place, { on: patch.markedForReview });
            if (patch.text !== undefined && written)
                return write(id, cleanText(patch.text));
            const from = given(before);
            const to = given({ ...from, ...patch });
            if (patch.text !== undefined) {
                if (typing?.id !== id) settleTyping();
                typing = { id, from: typing?.from ?? from, to };
                clearTimeout(typed);
                typed = setTimeout(settleTyping, typingEndsMs);
            } else if (patch.choices) {
                settleTyping();
                record('ANSWER_CHANGE', place, { from, to });
            }
        },
        settleTyping,
        settle() {
            settleTyping();
            saveDrafts();
        },
    };
}

type Sound = { at: number; playing: boolean; seekFrom?: number; timer?: Timer };

/**
 * What happens to the recordings, heard from outside the player. When a link expires the player
 * loads another and returns to its place and speed by itself, which is not the learner's doing.
 */
function soundLog({ record }: Pick<ReturnType<typeof activityLog>, 'record'>) {
    let ids = new Map<string, string>();
    const sounds = new Map<string, Sound>();
    let rate = 1;

    function heard({ target }: SyntheticEvent) {
        if (!(target instanceof HTMLMediaElement)) return;
        const mediaId = ids.get(target.getAttribute('src') ?? '');
        if (!mediaId) return;
        const sound = sounds.get(mediaId) ?? { at: 0, playing: false };
        sounds.set(mediaId, sound);
        return { target, mediaId, sound };
    }
    function settleSeek(mediaId: string, sound: Sound) {
        clearTimeout(sound.timer);
        const from = sound.seekFrom;
        sound.seekFrom = undefined;
        if (from !== undefined && Math.abs(sound.at - from) >= 0.5)
            record(
                'AUDIO_SEEK',
                {},
                {
                    mediaId,
                    at: seconds(from),
                    seekTo: seconds(sound.at),
                },
            );
    }
    function pause(mediaId: string, sound: Sound) {
        settleSeek(mediaId, sound);
        if (!sound.playing) return;
        sound.playing = false;
        record('AUDIO_PAUSE', {}, { mediaId, at: seconds(sound.at) });
    }
    return {
        /** Links change when they are renewed. */
        setPaper({ sections }: Paper) {
            const groups = sections.flatMap(({ groups }) => groups);
            const questions = groups.flatMap(({ questions }) => questions);
            ids = new Map(
                [...sections, ...groups, ...questions]
                    .flatMap(({ media }) => media)
                    .map(({ id, url }) => [url, id]),
            );
        },
        /** A player that leaves the page is silent, and says nothing more. */
        settle() {
            for (const [mediaId, sound] of sounds) settleSeek(mediaId, sound);
        },
        leave() {
            for (const [mediaId, sound] of sounds) pause(mediaId, sound);
        },
        handlers: {
            onPlayCapture(event: SyntheticEvent) {
                const { mediaId, sound } = heard(event) ?? {};
                if (!mediaId || !sound || sound.playing) return;
                settleSeek(mediaId, sound);
                sound.playing = true;
                record('AUDIO_PLAY', {}, { mediaId, at: seconds(sound.at) });
            },
            onPauseCapture(event: SyntheticEvent) {
                const { target, mediaId, sound } = heard(event) ?? {};
                // A dead link stops too, and playing goes on with the next one.
                if (mediaId && sound && !target?.error) pause(mediaId, sound);
            },
            onTimeUpdateCapture(event: SyntheticEvent) {
                const { target, sound } = heard(event) ?? {};
                // A new link reports the start before it has loaded.
                if (sound && target?.readyState && !target.seeking)
                    sound.at = target.currentTime;
            },
            onSeekingCapture(event: SyntheticEvent) {
                const { target, mediaId, sound } = heard(event) ?? {};
                if (!mediaId || !sound || !target?.readyState) return;
                sound.seekFrom ??= sound.at;
                sound.at = target.currentTime;
                clearTimeout(sound.timer);
                sound.timer = setTimeout(
                    () => settleSeek(mediaId, sound),
                    seekEndsMs,
                );
            },
            onRateChangeCapture(event: SyntheticEvent) {
                const { target, mediaId, sound } = heard(event) ?? {};
                if (!mediaId || !sound || !target?.readyState) return;
                if (target.playbackRate === rate) return;
                rate = target.playbackRate;
                record(
                    'AUDIO_RATE',
                    {},
                    {
                        mediaId,
                        at: seconds(sound.at),
                        rate,
                    },
                );
            },
        },
    };
}

/** Records what the learner does while taking a test. Never in the way of the test itself. */
export function useActivityLog(
    attemptId: string,
    paper: Paper,
    section: PaperSection,
) {
    const userId = useAccount().session.id;
    const locale = useLocale();
    const [log] = useState(() => activityLog(userId, attemptId));
    const [answers] = useState(() => answerLog(log, paper));
    const [sounds] = useState(() => soundLog(log));
    const opened = useRef(false);
    useEffect(() => sounds.setPaper(paper), [sounds, paper]);

    /** Everything that waits is told, kept, and sent. */
    const finish = useMemo(
        () => () => {
            answers.settle();
            sounds.leave();
            log.keep();
            rememberSending(attemptId, log.flush());
        },
        [answers, sounds, log, attemptId],
    );
    const open = useEffectEvent(() => {
        // React runs effects twice in development.
        if (opened.current) return;
        opened.current = true;
        log.record(
            'ATTEMPT_OPEN',
            {},
            {
                device: device(),
                screenWidth: screen.width,
                screenHeight: screen.height,
                viewportWidth: innerWidth,
                viewportHeight: innerHeight,
                locale,
                appVersion: version,
            },
        );
    });
    useEffect(() => {
        open();
        log.start();
        void sendKept(userId, log.key);
        const onVisibility = () => {
            if (document.visibilityState === 'visible')
                return log.record('TAB_VISIBLE');
            answers.settle();
            sounds.settle();
            log.record('TAB_HIDDEN');
            log.keep();
            void log.flush();
        };
        document.addEventListener('visibilitychange', onVisibility);
        return () => {
            document.removeEventListener('visibilitychange', onVisibility);
            log.stop();
            finish();
        };
    }, [log, answers, sounds, finish, userId]);
    useEffect(() => {
        sounds.leave();
        log.record('PART_OPEN', { sectionId: section.id });
    }, [log, sounds, section.id]);

    return {
        view: answers.view,
        change: answers.change,
        /** The learner left a field. */
        settleTyping: answers.settleTyping,
        sounds: sounds.handlers,
        finish,
    };
}
