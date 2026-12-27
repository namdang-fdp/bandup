'use client';

import { X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { ListState } from '@/components/list-state';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import type { FeatureCode } from '../api/admin';
import {
    useDropPerson,
    useFeatures,
    useFeaturesOf,
} from '../hooks/use-admin-data';
import { useFormats } from '../utils/format';
import { ChooseForm } from './choose-form';
import { Nothing, Panel } from './panel';

/** What was opened for one person in particular. */
export function OpenFeatures({ userId }: { userId: string }) {
    const t = useTranslations('admin.openFeatures');
    const names = useTranslations('admin.features');
    const { date } = useFormats();
    const chosen = useFeaturesOf(userId);
    const features = useFeatures();
    const drop = useDropPerson();
    const [adding, add] = useState<FeatureCode | null>(null);
    const levelOf = (code: string) =>
        features.data?.find((one) => one.code === code)?.level;
    const left = (features.data ?? []).filter(
        ({ code, personal }) =>
            personal && !chosen.data?.some(({ feature }) => feature === code),
    );
    return (
        <Panel
            title={t('title')}
            hint={t('hint')}
            span={2}
            actions={
                left.length > 0 && (
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button variant="outline" size="sm">
                                {t('add')}
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                            {left.map(({ code }) => (
                                <DropdownMenuItem
                                    key={code}
                                    onSelect={() => add(code)}
                                >
                                    {names(`name.${code}`)}
                                </DropdownMenuItem>
                            ))}
                        </DropdownMenuContent>
                    </DropdownMenu>
                )
            }
        >
            <ListState query={chosen} rows={1}>
                {(all) =>
                    all.length ? (
                        <ul className="grid divide-y">
                            {all.map(({ feature, endsAt, note }) => (
                                <li
                                    key={feature}
                                    className="flex items-center gap-3 py-2 first:pt-0"
                                >
                                    <div className="min-w-0 flex-1">
                                        <p className="font-bold">
                                            {names(`name.${feature}`)}
                                        </p>
                                        <p className="text-muted-foreground font-medium break-words">
                                            {[
                                                endsAt
                                                    ? names('until', {
                                                          date: date(endsAt),
                                                      })
                                                    : names('forever'),
                                                note,
                                            ]
                                                .filter(Boolean)
                                                .join(' · ')}
                                        </p>
                                        {levelOf(feature) === 'OFF' && (
                                            <p className="text-warning font-semibold">
                                                {t('off')}
                                            </p>
                                        )}
                                        {levelOf(feature) === 'EVERYONE' && (
                                            <p className="text-muted-foreground font-medium">
                                                {t('everyone')}
                                            </p>
                                        )}
                                    </div>
                                    <Button
                                        variant="ghost"
                                        size="icon"
                                        disabled={drop.isPending}
                                        aria-label={names('remove', {
                                            name: names(`name.${feature}`),
                                        })}
                                        onClick={() =>
                                            drop.mutate({ feature, userId })
                                        }
                                    >
                                        <X className="size-5" />
                                    </Button>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <Nothing>{t('none')}</Nothing>
                    )
                }
            </ListState>
            <Dialog open={!!adding} onOpenChange={(open) => !open && add(null)}>
                <DialogContent closeLabel={names('close')}>
                    {adding && (
                        <>
                            <DialogHeader>
                                <DialogTitle>
                                    {names(`name.${adding}`)}
                                </DialogTitle>
                                <DialogDescription>
                                    {levelOf(adding) === 'OFF'
                                        ? t('off')
                                        : names(`text.${adding}`)}
                                </DialogDescription>
                            </DialogHeader>
                            <ChooseForm
                                feature={adding}
                                userId={userId}
                                onDone={() => add(null)}
                                onCancel={() => add(null)}
                            />
                        </>
                    )}
                </DialogContent>
            </Dialog>
        </Panel>
    );
}
