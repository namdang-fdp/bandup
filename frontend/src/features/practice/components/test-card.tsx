import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { TestCover } from '@/components/covers/test-cover';
import type { TestSummary } from '../api/attempts';
import { useAttemptText } from '../hooks/use-attempt-text';

/** One test to choose, with its cover. */
export function TestCard({ test, href }: { test: TestSummary; href: string }) {
    const content = useTranslations('content');
    const text = useAttemptText();
    return (
        <Link
            href={href}
            className="group focus-visible:ring-ring/50 bg-card flex h-full flex-col overflow-hidden rounded-3xl shadow-sm transition-shadow outline-none hover:shadow-lg focus-visible:ring-[3px]"
        >
            <span className="relative block aspect-video overflow-hidden">
                <TestCover test={test} />
            </span>
            <span className="grid gap-1 px-5 pt-4 pb-5">
                <span className="group-hover:text-brand-text text-lg leading-snug font-extrabold break-words">
                    {test.title}
                </span>
                <span className="text-muted-foreground text-sm font-semibold">
                    {text.scope(test)} ·{' '}
                    {content('view.minutes', {
                        count: Math.round(test.durationSeconds / 60),
                    })}
                    {test.topic && ` · ${content(`topic.${test.topic}`)}`}
                    {test.difficulty &&
                        ` · ${content(`difficulty.${test.difficulty}`)}`}
                    {test.aiGenerated && ` · ${content('source.AI_GENERATED')}`}
                </span>
            </span>
        </Link>
    );
}
