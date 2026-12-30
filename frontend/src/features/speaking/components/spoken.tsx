import { useTranslations } from 'next-intl';
import { cn } from '@/lib/utils';
import type { Answer } from '../api/speaking';
import { segmentsOf, tokensOf, type Token } from '../utils/transcript';
import { usePlayer } from './result-player';

/** What was said, moving with its sound. A marked quote is a button for what stands under the words. */
export function Spoken({
    phrases,
    url,
    quotes = [],
    chosen,
    onChoose,
}: {
    phrases: Answer['phrases'];
    url: string | null;
    quotes?: string[];
    chosen?: number;
    onChoose?: (quote: number) => void;
}) {
    const t = useTranslations('speaking.result');
    const player = usePlayer();
    const tokens = phrases ? tokensOf(phrases) : [];
    const now = url && player.url === url ? player.at : -1;
    const show = (token: Token, i: number, marked: boolean) =>
        token.kind === 'word' ? (
            <span key={i}>
                <Word
                    token={token}
                    on={now >= token.at && now < token.at + token.length}
                    onPlay={
                        url && !marked
                            ? () => player.play(url, token.at)
                            : undefined
                    }
                />{' '}
            </span>
        ) : (
            <span
                key={i}
                className="bg-warning-soft text-warning mr-1.5 inline-block rounded-full px-2.5 text-sm leading-6 font-bold"
            >
                {token.kind === 'pause'
                    ? t('pause', { seconds: token.seconds })
                    : token.text}
            </span>
        );
    return (
        <p className="text-lg leading-[1.9] font-semibold">
            <span className="sr-only">{t('you')}: </span>
            {phrases === null ? (
                <em className="text-muted-foreground">{t('unheard')}</em>
            ) : !tokens.length ? (
                <em className="text-muted-foreground">{t('silence')}</em>
            ) : (
                <span lang="en">
                    {segmentsOf(tokens, quotes).map(({ tokens, quote }, i) => {
                        const words = tokens.map((token, i) =>
                            show(token, i, quote !== undefined),
                        );
                        if (quote === undefined)
                            return <span key={i}>{words}</span>;
                        const choose = () => onChoose?.(quote);
                        return (
                            // Not a button element: that one does not break over lines like words do.
                            <span
                                key={i}
                                role="button"
                                tabIndex={0}
                                aria-expanded={chosen === quote}
                                onClick={choose}
                                onKeyDown={(event) => {
                                    if (![' ', 'Enter'].includes(event.key))
                                        return;
                                    event.preventDefault();
                                    choose();
                                }}
                                className={cn(
                                    'border-destructive bg-destructive-soft hover:bg-destructive/15 focus-visible:ring-ring/50 mr-1 rounded-md border-b-2 box-decoration-clone py-0.5 pl-1 transition-colors outline-none focus-visible:ring-[3px]',
                                    chosen === quote && 'bg-destructive/20',
                                )}
                            >
                                {words}
                            </span>
                        );
                    })}
                </span>
            )}
        </p>
    );
}

/** A word plays the recording from its place. Only a mouse needs that: the player has a slider. */
function Word({
    token,
    on,
    onPlay,
}: {
    token: Extract<Token, { kind: 'word' }>;
    on: boolean;
    onPlay?: () => void;
}) {
    const t = useTranslations('speaking.result');
    const className = cn(
        'rounded-md transition-colors',
        onPlay && 'cursor-pointer hover:bg-accent',
        on && 'bg-skill-speaking-soft text-skill-speaking',
        token.weak &&
            'decoration-destructive underline decoration-wavy decoration-2 underline-offset-4',
    );
    if (token.weak)
        return (
            <mark
                title={t('accuracy', { score: Math.round(token.accuracy!) })}
                onClick={onPlay}
                className={cn('bg-transparent text-inherit', className)}
            >
                {token.text}
            </mark>
        );
    return (
        <span onClick={onPlay} className={className}>
            {token.text}
        </span>
    );
}
