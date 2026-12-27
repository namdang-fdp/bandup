import { Volume2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { ApiError } from '@/lib/api/errors';
import { serverNow } from '../../api/attempts';
import { playRecording, type Recording } from '../../api/mock-exams';

type Phase =
    /** Waits for the first click. */
    | 'ready'
    | 'loading'
    | 'playing'
    /** Stopped by the browser or by a key of the headset. */
    | 'stopped'
    | 'broken'
    | 'done';

const retryMs = 3_000;
/** Kept for the next visit of the page. The sound itself goes on by the clock of the server. */
let volume = 1;

/** The one to go on with: the last that was started, else the first. */
const reached = (recordings: Recording[]) =>
    Math.max(
        0,
        recordings.findLastIndex(({ startedAt }) => startedAt !== null),
    );

/**
 * All recordings of the listening part, one after another. Each is played once: there is no way
 * back and no pause, and after a reload it goes on where the server says it is by now.
 */
export function Recordings({
    examId,
    recordings,
    partName,
    openPart,
    onOpenPart,
    renew,
}: {
    examId: string;
    recordings: Recording[];
    partName: (sectionId: string) => string;
    /** The part the learner looks at. */
    openPart: string;
    onOpenPart: (sectionId: string) => void;
    /** Reads again how far the recordings are. */
    renew: () => Promise<Recording[] | undefined>;
}) {
    const t = useTranslations('mockExam.audio');
    const audio = useRef<HTMLAudioElement>(null);
    const [at, setAt] = useState(() => reached(recordings));
    const [phase, setPhase] = useState<Phase>('ready');
    const [url, setUrl] = useState<string>();
    const [loud, setLoud] = useState(volume);
    /** Where to go on, in seconds. A function, because loading takes time too. */
    const from = useRef<() => number>(() => 0);
    /** Whether this page has played any of the current one. */
    const heard = useRef(false);
    const { mediaId, sectionId } = recordings[at];
    const live = useRef(false);

    async function start(index: number) {
        const one = recordings[index];
        setAt(index);
        setPhase('loading');
        try {
            const fresh = !heard.current && one.startedAt === null;
            const now = await playRecording(examId, one.mediaId);
            if (!live.current) return;
            const place = audio.current!.currentTime;
            if (!heard.current)
                from.current = fresh
                    ? () => 0
                    : () => (serverNow() - Date.parse(now.startedAt)) / 1000;
            else from.current = () => place;
            if (now.url === url) audio.current!.load();
            else setUrl(now.url);
        } catch (error) {
            if (!live.current) return;
            const code = error instanceof ApiError ? error.code : '';
            // Another tab is further.
            if (code === 'AUDIO_PASSED') {
                const all = await renew();
                if (live.current && all) void start(reached(all));
            } else if (error instanceof ApiError && error.status === 409)
                setPhase('done');
            else setPhase('broken');
        }
    }
    function next() {
        heard.current = false;
        if (at + 1 < recordings.length) void start(at + 1);
        else setPhase('done');
    }
    async function play() {
        const element = audio.current!;
        const place = from.current();
        if (place >= element.duration) return next();
        // The first words must not be cut off because the network took a moment.
        if (place > 0) element.currentTime = place;
        try {
            await element.play();
        } catch (error) {
            // It wants a click first. Any other reason reports itself through onError.
            if ((error as DOMException).name === 'NotAllowedError')
                setPhase('stopped');
        }
    }
    function press() {
        // Safari lets an element play later only when it was touched during a click.
        audio.current!.load();
        if (phase !== 'stopped' || !url) return void start(at);
        setPhase('loading');
    }

    const begin = useEffectEvent(() => {
        live.current = true;
        // The click that opened the exam allows sound. Without one the button asks for it.
        if (phase === 'ready' && navigator.userActivation?.hasBeenActive)
            void start(at);
    });
    useEffect(() => {
        begin();
        return () => {
            live.current = false;
        };
    }, []);
    const again = useEffectEvent(() => void start(at));
    useEffect(() => {
        if (phase !== 'broken') return;
        const timer = setTimeout(() => again(), retryMs);
        return () => clearTimeout(timer);
    }, [phase]);

    const part = partName(sectionId);
    return (
        <section
            aria-label={t('title')}
            className="bg-card flex flex-wrap items-center gap-x-4 gap-y-2 border-b px-4 py-2 md:px-6"
        >
            {/* No controls on purpose: a mock exam plays it once. */}
            <audio
                ref={audio}
                src={url}
                preload="auto"
                data-media={mediaId}
                onLoadedMetadata={({ currentTarget }) => {
                    currentTarget.volume = loud;
                    void play();
                }}
                onPlaying={() => {
                    heard.current = true;
                    setPhase('playing');
                }}
                onPause={({ currentTarget }) => {
                    if (
                        phase !== 'playing' ||
                        currentTarget.ended ||
                        currentTarget.error
                    )
                        return;
                    // The recording of an exam does not wait.
                    const place = currentTarget.currentTime;
                    const since = Date.now();
                    from.current = () => place + (Date.now() - since) / 1000;
                    setPhase('stopped');
                }}
                onEnded={next}
                onError={() => url && setPhase('broken')}
            />
            <p role="status" className="min-w-0 flex-1 basis-56 font-bold">
                {phase === 'broken'
                    ? t('broken')
                    : phase === 'done'
                      ? t('done')
                      : t(phase === 'playing' ? 'playing' : 'once', { part })}
            </p>
            {phase === 'playing' && sectionId !== openPart && (
                <Button
                    variant="outline"
                    size="sm"
                    onClick={() => onOpenPart(sectionId)}
                >
                    {t('openPart', { part })}
                </Button>
            )}
            {(phase === 'ready' || phase === 'stopped') && (
                <Button onClick={press}>
                    {t(
                        phase === 'ready' && recordings[at].startedAt === null
                            ? 'start'
                            : 'goOn',
                    )}
                </Button>
            )}
            {phase !== 'done' && (
                <div className="flex w-40 items-center gap-3">
                    <Volume2 aria-hidden="true" className="size-5 shrink-0" />
                    <Slider
                        value={[loud]}
                        max={1}
                        step={0.05}
                        thumbLabel={t('volume')}
                        thumbText={`${Math.round(loud * 100)}%`}
                        onValueChange={([value]) => {
                            volume = value;
                            setLoud(value);
                            audio.current!.volume = value;
                        }}
                        className="h-11"
                    />
                </div>
            )}
        </section>
    );
}
