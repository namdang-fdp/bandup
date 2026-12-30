import { useLocale, useTranslations } from 'next-intl';
import { ListState } from '@/components/list-state';
import { Card, CardContent } from '@/components/ui/card';
import { useAlleys } from '../hooks/use-admin-rooms';
import { Confirmed } from './admin-confirm';
import { Nothing } from './admin-nothing';

/** The alleys that are open now and who is in them. */
export function AdminAlleys() {
    const t = useTranslations('room.admin');
    const locale = useLocale();
    const time = (value: string) =>
        new Date(value).toLocaleString(locale, {
            dateStyle: 'short',
            timeStyle: 'short',
        });
    return (
        <ListState query={useAlleys()}>
            {(alleys) =>
                alleys.length ? (
                    <ul className="grid gap-4">
                        {alleys.map(({ id, createdAt, people }) => (
                            <li key={id}>
                                <Card>
                                    <CardContent className="grid gap-4">
                                        <div>
                                            <h2 className="text-lg">
                                                {t('strollers', {
                                                    count: people.length,
                                                })}
                                            </h2>
                                            <p className="text-muted-foreground text-sm">
                                                {t('openSince', {
                                                    time: time(createdAt),
                                                })}
                                            </p>
                                        </div>
                                        {people.length > 0 && (
                                            <ul className="grid gap-3">
                                                {people.map((person) => {
                                                    const name =
                                                        person.displayName ??
                                                        t('nobody');
                                                    return (
                                                        <li
                                                            key={person.userId}
                                                            className="flex flex-wrap items-center gap-3"
                                                        >
                                                            <div className="min-w-0 flex-1 basis-60">
                                                                <p className="font-bold break-words">
                                                                    {name}
                                                                </p>
                                                                <p className="text-muted-foreground text-sm">
                                                                    {t(
                                                                        'inSince',
                                                                        {
                                                                            time: time(
                                                                                person.joinedAt,
                                                                            ),
                                                                        },
                                                                    )}
                                                                </p>
                                                            </div>
                                                            <Confirmed
                                                                title={t(
                                                                    'showOutTitle',
                                                                    { name },
                                                                )}
                                                                text={t(
                                                                    'showOutText',
                                                                )}
                                                                action={{
                                                                    type: 'showOut',
                                                                    alleyId: id,
                                                                    userId: person.userId,
                                                                }}
                                                            >
                                                                {t('showOut')}
                                                            </Confirmed>
                                                        </li>
                                                    );
                                                })}
                                            </ul>
                                        )}
                                    </CardContent>
                                </Card>
                            </li>
                        ))}
                    </ul>
                ) : (
                    <Nothing>{t('noAlleys')}</Nothing>
                )
            }
        </ListState>
    );
}
