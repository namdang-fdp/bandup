'use client';

import { X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useState } from 'react';
import { FormError } from '@/components/form-error';
import { ListState } from '@/components/list-state';
import { Button } from '@/components/ui/button';
import {
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { useBuyers } from '@/lib/billing/admin';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import type { FeatureCode, PersonRow } from '../api/admin';
import { useDropPerson, useFeaturePeople } from '../hooks/use-admin-data';
import { useFormats } from '../utils/format';
import { ChooseForm } from './choose-form';
import { PersonPicker } from './person-picker';

/** The people one feature is open to. Lives inside an open dialog only. */
export function FeaturePeople({ feature }: { feature: FeatureCode }) {
    const t = useTranslations('admin.features');
    const message = useErrorMessage();
    const { date } = useFormats();
    const people = useFeaturePeople(feature);
    const names = useBuyers(
        (people.data ?? []).map(({ userId }) => userId).sort(),
        true,
    );
    const drop = useDropPerson();
    const [picked, pick] = useState<PersonRow | null>(null);
    const name = (id: string) =>
        names.data?.get(id) ?? (names.isPending ? '…' : t('unknown'));
    return (
        <>
            <DialogHeader>
                <DialogTitle>
                    {picked
                        ? t('openTo', { name: picked.name })
                        : t(`name.${feature}`)}
                </DialogTitle>
                <DialogDescription>
                    {picked ? t(`name.${feature}`) : t('peopleHint')}
                </DialogDescription>
            </DialogHeader>
            {picked ? (
                <ChooseForm
                    feature={feature}
                    userId={picked.id}
                    onDone={() => pick(null)}
                    onCancel={() => pick(null)}
                />
            ) : (
                <>
                    <PersonPicker onPick={pick} />
                    <ListState query={people} rows={1}>
                        {(all) =>
                            all.length ? (
                                <ul className="grid max-h-80 divide-y overflow-y-auto">
                                    {all.map(({ userId, endsAt, note }) => (
                                        <li
                                            key={userId}
                                            className="flex items-center gap-3 py-2.5"
                                        >
                                            <div className="min-w-0 flex-1">
                                                <Link
                                                    href={`/admin/users/${userId}`}
                                                    className="block truncate font-bold underline-offset-4 hover:underline"
                                                >
                                                    {name(userId)}
                                                </Link>
                                                <p className="text-muted-foreground font-medium break-words">
                                                    {[
                                                        endsAt
                                                            ? t('until', {
                                                                  date: date(
                                                                      endsAt,
                                                                  ),
                                                              })
                                                            : t('forever'),
                                                        note,
                                                    ]
                                                        .filter(Boolean)
                                                        .join(' · ')}
                                                </p>
                                            </div>
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                aria-label={t('remove', {
                                                    name: name(userId),
                                                })}
                                                disabled={drop.isPending}
                                                onClick={() =>
                                                    drop.mutate({
                                                        feature,
                                                        userId,
                                                    })
                                                }
                                            >
                                                <X className="size-5" />
                                            </Button>
                                        </li>
                                    ))}
                                </ul>
                            ) : (
                                <p className="text-muted-foreground font-semibold">
                                    {t('nobody')}
                                </p>
                            )
                        }
                    </ListState>
                    <FormError>{drop.error && message(drop.error)}</FormError>
                </>
            )}
        </>
    );
}
