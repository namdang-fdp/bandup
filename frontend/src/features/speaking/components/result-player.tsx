import { Pause, Play } from 'lucide-react';
import { useTranslations } from 'next-intl';
import {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
    type ReactNode,
} from 'react';
import { createContext, useContext } from 'react';
import { cn } from '@/lib/utils';
import { clockText } from '../hooks/use-seconds';

type Player = {
    /** The recording that sounds, by its address. */
    url: string | null;
    playing: boolean;
    /** Seconds. */
    at: number;
    /** Plays from a moment, and only for so long when `length` is there. */
    play: (url: string, from?: number, length?: number) => void;
    pause: () => void;
    /** For a link that comes later: Safari only starts what was touched in the click itself. */
    touch: () => void;
};
const Context = createContext<Player | null>(null);
export const usePlayer = () => useContext(Context)!;

/** One sound at a time for the whole page: answers, and single words out of them. */
export function PlayerProvider({ children }: { children: ReactNode }) {
    const audio = useRef<HTMLAudioElement>(null);
    const until = useRef(Infinity);
    const [url, setUrl] = useState<string | null>(null);
    const [playing, setPlaying] = useState(false);
    const [at, setAt] = useState(0);
    const pause = useCallback(() => audio.current?.pause(), []);
    const play = useCallback((next: string, from?: number, length?: number) => {
        const sound = audio.current!;
        if (sound.getAttribute('src') !== next) {
            sound.src = next;
            setUrl(next);
        }
        if (from !== undefined) {
            sound.currentTime = from;
            setAt(from);
        }
        until.current = length ? (from ?? 0) + length : Infinity;
        void sound.play().catch(() => setPlaying(false));
    }, []);
    const touch = useCallback(() => {
        const sound = audio.current!;
        sound.pause();
        sound.removeAttribute('src');
        sound.load();
        setUrl(null);
    }, []);
    useEffect(() => {
        if (!playing) return;
        let frame = 0;
        const follow = () => {
            const sound = audio.current;
            if (!sound) return;
            if (sound.currentTime >= until.current) sound.pause();
            setAt(sound.currentTime);
            frame = requestAnimationFrame(follow);
        };
        follow();
        return () => cancelAnimationFrame(frame);
    }, [playing]);
    const player = useMemo(
        () => ({ url, playing, at, play, pause, touch }),
        [url, playing, at, play, pause, touch],
    );
    return (
        <Context.Provider value={player}>
            <audio
                ref={audio}
                preload="none"
                hidden
                onPlay={() => setPlaying(true)}
                onPause={() => setPlaying(false)}
                onEnded={() => {
                    setPlaying(false);
                    setAt(0);
                }}
            />
            {children}
        </Context.Provider>
    );
}

/** Play, a line to jump on, and how long it is. The length is known before the file is loaded. */
export function Clip({
    url,
    seconds,
    label,
}: {
    url: string;
    seconds: number;
    label: string;
}) {
    const t = useTranslations('speaking.result');
    const player = usePlayer();
    const mine = player.url === url;
    const playing = mine && player.playing;
    const at = mine ? Math.min(player.at, seconds) : 0;
    const Icon = playing ? Pause : Play;
    return (
        <div className="flex items-center gap-3 print:hidden">
            <button
                type="button"
                aria-label={`${t(playing ? 'pauseClip' : 'listen')}: ${label}`}
                onClick={() =>
                    playing ? player.pause() : player.play(url, at)
                }
                className="bg-skill-speaking focus-visible:ring-ring/50 grid size-10 shrink-0 place-items-center rounded-full text-white transition-[scale,filter] outline-none hover:brightness-110 focus-visible:ring-[3px] active:scale-95"
            >
                <Icon
                    aria-hidden
                    className={cn(
                        'size-4 fill-current',
                        !playing && 'translate-x-px',
                    )}
                />
            </button>
            <input
                type="range"
                min={0}
                max={seconds}
                step={0.1}
                value={at}
                aria-label={t('position')}
                aria-valuetext={clockText(Math.floor(at))}
                onChange={({ target }) => player.play(url, +target.value)}
                className="accent-skill-speaking h-1.5 min-w-0 flex-1 cursor-pointer"
            />
            <span className="text-muted-foreground w-12 shrink-0 text-right text-sm font-bold tabular-nums">
                {clockText(Math.round(playing || at ? at : seconds))}
            </span>
        </div>
    );
}
