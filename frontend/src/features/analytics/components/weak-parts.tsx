'use client';

import { Target } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useExamText } from '@/components/exam/exam-labels';
import { ListState } from '@/components/list-state';
import { Tile, TileEmpty } from '@/components/tile';
import { cn } from '@/lib/utils';
import { useGoalProgress } from '../hooks/use-analytics';
import { skillColors } from '../utils/colors';
import { weakestFirst } from '../utils/weakest';

/** The weak part of each skill, the weakest first. */
export function WeakParts() {
    const t = useTranslations('home');
    const { part } = useExamText();
    const { exam, query } = useGoalProgress();
    return (
        <Tile
            look={{ icon: Target, color: 'bg-warning-soft text-warning' }}
            title={t('weakParts')}
        >
            <ListState query={query} rows={1}>
                {({ skills }) => {
                    const weak = weakestFirst(skills);
                    if (!weak.length)
                        return (
                            <TileEmpty
                                text={t('weakNone')}
                                href={`/practice?exam=${exam}`}
                                action={t('choose')}
                            />
                        );
                    return (
                        <ul className="grid gap-5">
                            {weak.map(({ skill, partCode, right, total }) => (
                                <li key={skill}>
                                    <Link
                                        href={`/practice?exam=${exam}&skill=${skill}`}
                                        className="group focus-visible:ring-ring/50 grid gap-2 rounded-lg outline-none focus-visible:ring-[3px]"
                                    >
                                        <span className="flex flex-wrap items-baseline justify-between gap-x-3">
                                            <span className="font-bold group-hover:underline">
                                                {part(partCode)}
                                            </span>
                                            <span className="text-muted-foreground text-sm font-semibold tabular-nums">
                                                {t('right', { right, total })}
                                            </span>
                                        </span>
                                        <span
                                            aria-hidden
                                            className={cn(
                                                'bg-muted block h-2.5 overflow-hidden rounded-full',
                                                skillColors[skill],
                                            )}
                                        >
                                            <span
                                                className="block h-full rounded-full bg-current"
                                                style={{
                                                    width: `${(right / total) * 100}%`,
                                                }}
                                            />
                                        </span>
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    );
                }}
            </ListState>
        </Tile>
    );
}
