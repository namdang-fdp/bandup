import { useTranslations } from 'next-intl';
import type { TestReview } from '../api/tests';
import { useTestText } from './test-labels';

/** Every step so far, oldest first. Authors do not learn who reviewed them. */
export function ReviewHistory({
    reviews,
    mine = false,
}: {
    reviews: TestReview[];
    /** The reader is the author. */
    mine?: boolean;
}) {
    const t = useTranslations('content');
    const text = useTestText();
    return (
        <section className="grid gap-3">
            <h2 className="font-sans text-base font-extrabold">
                {t('history.title')}
            </h2>
            <ol className="grid gap-4">
                {reviews.map(({ id, action, actorName, createdAt, note }) => (
                    <li key={id} className="min-w-0 break-words">
                        <p className="font-extrabold">
                            {t(`history.${action}`, {
                                name: !mine
                                    ? (actorName ?? t('unknownUser'))
                                    : t(
                                          action === 'SUBMIT' ||
                                              action === 'WITHDRAW'
                                              ? 'history.author'
                                              : 'history.someone',
                                      ),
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
