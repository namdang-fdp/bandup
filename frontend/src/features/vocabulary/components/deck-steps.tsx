import { useTranslations } from 'next-intl';
import { useExamText } from '@/components/exam/exam-labels';
import type { DeckStep } from '../api/deck-reviews';

/** Every step of sharing so far, oldest first. */
export function DeckSteps({ steps }: { steps: DeckStep[] }) {
    const t = useTranslations('content');
    const own = useTranslations('vocabulary.review');
    const text = useExamText();
    return (
        <section className="grid gap-3">
            <h2 className="font-sans text-base font-extrabold">
                {t('history.title')}
            </h2>
            <ol className="grid gap-4">
                {steps.map(({ id, action, actorName, createdAt, note }) => (
                    <li key={id} className="min-w-0 break-words">
                        <p className="font-extrabold">
                            {own(`step.${action}`, {
                                name: actorName ?? t('unknownUser'),
                            })}
                        </p>
                        <p className="text-muted-foreground text-sm font-semibold tabular-nums">
                            {text.date(createdAt)}, {text.time(createdAt)}
                        </p>
                        {note && (
                            <p className="mt-1 whitespace-pre-line">{note}</p>
                        )}
                    </li>
                ))}
            </ol>
        </section>
    );
}
