import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import type { MyTestFlag } from '../api/flags';
import { useFlagPlace } from './test-flags';

/** What learners reported, for the author: where and why, never who or their words. */
export function MyFlags({
    flags,
    onOpen,
}: {
    flags: MyTestFlag[];
    onOpen: (questionId: string) => void;
}) {
    const t = useTranslations('content.flags');
    const place = useFlagPlace();
    return (
        <Card className="gap-3 px-5">
            <h2 className="font-sans text-base font-extrabold">{t('mine')}</h2>
            <p className="text-muted-foreground text-sm font-semibold">
                {t('mineText')}
            </p>
            <ul className="divide-y">
                {flags.map((flag) => (
                    <li
                        key={`${flag.questionId}-${flag.reason}`}
                        className="py-2 break-words"
                    >
                        <p className="font-extrabold">
                            {t(`reasons.${flag.reason}`)}
                        </p>
                        {flag.questionId ? (
                            <Button
                                variant="link"
                                className="h-auto min-h-8 justify-start p-0 text-left whitespace-normal underline"
                                onClick={() => onOpen(flag.questionId!)}
                            >
                                {place(flag)}
                            </Button>
                        ) : (
                            <p className="font-semibold">{place(flag)}</p>
                        )}
                    </li>
                ))}
            </ul>
        </Card>
    );
}
