'use client';

import { Heart, Lightbulb } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { cn } from '@/lib/utils';
import type { Reactions } from '../api/feedback';
import { usePostActions } from '../hooks/use-post-actions';

const kinds = [
    {
        type: 'LIKE',
        name: 'like',
        Icon: Heart,
        look: 'bg-brand-soft text-primary hover:bg-brand',
        chosen: 'bg-primary text-primary-foreground hover:bg-primary',
        burst: 'text-primary',
    },
    {
        type: 'INSIGHTFUL',
        name: 'insightful',
        Icon: Lightbulb,
        look: 'bg-warning-soft text-warning hover:bg-level-c1-soft',
        chosen: 'bg-sun text-foreground hover:bg-sun',
        burst: 'text-sun',
    },
] as const;

/** Two ways to say thanks. Everyone sees the numbers, an account has one of them. */
export function PostReactions({
    postId,
    reactions,
    words = false,
}: {
    postId: string;
    reactions: Reactions;
    /** With their names written out. */
    words?: boolean;
}) {
    const t = useTranslations('blog');
    const { me, act, countOf } = usePostActions(postId);
    const [played, play] = useState<string>();
    return (
        <div
            role="group"
            aria-label={t('reactions')}
            className="flex flex-wrap gap-2"
        >
            {kinds.map(({ type, name, Icon, look, chosen, burst }) => {
                const on = me?.reaction === type;
                const count = countOf(type, reactions[name]);
                return (
                    <button
                        key={type}
                        type="button"
                        aria-pressed={on}
                        title={words ? undefined : t(`reaction.${name}`)}
                        className={cn(
                            'focus-visible:ring-ring/50 inline-flex h-11 min-w-11 items-center justify-center gap-2 rounded-full px-3 font-extrabold transition-[background-color,color,scale] duration-150 outline-none focus-visible:ring-[3px] active:scale-95 motion-reduce:active:scale-100',
                            words && 'px-5',
                            on ? chosen : look,
                        )}
                        onClick={() => {
                            play(on ? undefined : type);
                            act({ reaction: on ? null : type });
                        }}
                    >
                        <span className="relative">
                            {on && played === type && (
                                <span
                                    aria-hidden
                                    className={cn(
                                        'burst absolute inset-0 grid place-items-center',
                                        burst,
                                    )}
                                />
                            )}
                            <Icon
                                aria-hidden
                                className={cn(
                                    'relative size-5',
                                    on && 'fill-current',
                                    on && played === type && 'pop',
                                )}
                            />
                        </span>
                        <span className={cn(!words && 'sr-only')}>
                            {t(`reaction.${name}`)}
                        </span>
                        {count > 0 && (
                            <span
                                key={count}
                                className={cn(
                                    'tabular-nums',
                                    played === type &&
                                        'animate-in fade-in slide-in-from-bottom-2 duration-300 motion-reduce:animate-none',
                                )}
                            >
                                {count}
                            </span>
                        )}
                    </button>
                );
            })}
        </div>
    );
}
