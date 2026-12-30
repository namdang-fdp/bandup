'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { useState } from 'react';
import { ListState } from '@/components/list-state';
import { Segments } from '@/components/segments';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { gooeyToast } from '@/components/ui/goey-toaster';
import { Workspace } from '@/components/workspace';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import type { FeatureCode, FeatureLevel, FeatureRow } from '../api/admin';
import {
    said,
    useFeatures,
    useFreeTier,
    useSetLevel,
} from '../hooks/use-admin-data';
import { FeaturePeople } from './feature-people';
import { Limits } from './limits';
import { Bento, Panel } from './panel';

const levels: FeatureLevel[] = ['OFF', 'CHOSEN', 'EVERYONE'];

/** What is open, to whom, and how much of it. */
export function FeaturesPage() {
    const t = useTranslations('admin.features');
    const features = useFeatures();
    const [chosen, choose] = useState<FeatureCode>();
    const rows = (all: FeatureRow[], parent: FeatureCode) => (
        <Rows
            all={all}
            features={all.filter(
                ({ code, parent: above }) =>
                    code === parent || above === parent,
            )}
            onPeople={choose}
        />
    );
    return (
        <Workspace wide title={t('title')}>
            <ListState query={features}>
                {(all) => (
                    <Bento>
                        <Panel title={t('ai')} hint={t('aiHint')}>
                            {rows(all, 'AI')}
                        </Panel>
                        <Panel title={t('rooms')} span={3}>
                            {rows(all, 'ROOMS')}
                        </Panel>
                        <Panel title={t('signUp')} span={3}>
                            {rows(all, 'SIGN_UP')}
                        </Panel>
                        <Panel
                            title={t('aiLimits')}
                            hint={t('aiLimitsHint')}
                            span={3}
                        >
                            <Limits
                                codes={[
                                    'AI_BUDGET_USD',
                                    'AI_CAP_USD',
                                    'AI_DAY_USD',
                                    'AI_DAY_PACKAGES_USD',
                                    'TOM_DAY_USD',
                                ]}
                            />
                        </Panel>
                        <Panel
                            title={t('freeLimits')}
                            hint={t('freeLimitsHint')}
                            span={3}
                        >
                            <Limits
                                codes={[
                                    'FREE_WRITING_DAY',
                                    'FREE_SPEAKING_DAY',
                                    'FREE_IMPORT_DAY',
                                ]}
                            />
                        </Panel>
                        <Panel
                            title={t('callLimits')}
                            hint={t('callLimitsHint')}
                            span={3}
                        >
                            <Limits
                                codes={['CALL_VIDEO_GB', 'CALL_AUDIO_GB']}
                            />
                        </Panel>
                        <Panel
                            title={t('speechLimits')}
                            hint={t('speechLimitsHint')}
                            span={3}
                        >
                            <Limits
                                codes={[
                                    'SPEECH_HOURS',
                                    'SPEECH_PAID_USD',
                                    'SPEECH_PAID_SHADOWING_USD',
                                    'SPEECH_PAID_FREE_USD',
                                ]}
                            />
                            <PaidSpeech />
                        </Panel>
                        <Panel title={t('rate')} hint={t('rateHint')} span={3}>
                            <Limits codes={['USD_VND']} />
                        </Panel>
                    </Bento>
                )}
            </ListState>
            <Dialog
                open={!!chosen}
                onOpenChange={(open) => !open && choose(undefined)}
            >
                <DialogContent closeLabel={t('close')}>
                    {chosen && <FeaturePeople feature={chosen} />}
                </DialogContent>
            </Dialog>
        </Workspace>
    );
}

/** What the paid key has cost, beside the numbers where it stops. */
function PaidSpeech() {
    const t = useTranslations('admin.features');
    const format = useFormatter();
    const spent = useFreeTier().data?.speechPaidUsd;
    if (spent === undefined || spent === null) return null;
    return (
        <p className="text-muted-foreground mt-4 font-semibold">
            {t('speechSpent', {
                usd: format.number(spent, { maximumFractionDigits: 2 }),
            })}
        </p>
    );
}

function Rows({
    all,
    features,
    onPeople,
}: {
    all: FeatureRow[];
    features: FeatureRow[];
    onPeople: (feature: FeatureCode) => void;
}) {
    const t = useTranslations('admin.features');
    const message = useErrorMessage();
    const set = useSetLevel();
    return (
        <ul className="grid divide-y">
            {features.map(({ code, level, parent, personal, people }) => {
                const above = all.find((one) => one.code === parent);
                const closed = above?.level === 'OFF';
                // Moves at once: the answer of the server is a moment away.
                const shown =
                    set.isPending && set.variables.feature === code
                        ? set.variables.level
                        : level;
                return (
                    <li
                        key={code}
                        className="flex flex-wrap items-center gap-x-6 gap-y-3 py-4 first:pt-0 last:pb-0"
                    >
                        <div className="min-w-0 flex-1 basis-64">
                            <h3 className="font-sans text-lg font-extrabold">
                                {t(`name.${code}`)}
                            </h3>
                            <p className="text-muted-foreground font-medium text-pretty">
                                {closed
                                    ? t('closedBy', {
                                          parent: t(`name.${above.code}`),
                                      })
                                    : t(`text.${code}`)}
                            </p>
                        </div>
                        {personal && (shown === 'CHOSEN' || people > 0) && (
                            <Button
                                variant="outline"
                                size="sm"
                                aria-label={`${t(`name.${code}`)}: ${t('people', { count: people })}`}
                                onClick={() => onPeople(code)}
                            >
                                {t('people', { count: people })}
                            </Button>
                        )}
                        <Segments
                            label={t(`name.${code}`)}
                            className="max-sm:w-full"
                            value={shown}
                            items={levels
                                .filter((one) => personal || one !== 'CHOSEN')
                                .map((value) => ({
                                    value,
                                    text: t(
                                        `level.${personal || value === 'OFF' ? value : 'ON'}`,
                                    ),
                                }))}
                            onChange={(next) =>
                                set.mutate(
                                    { feature: code, level: next },
                                    {
                                        onSuccess: () => {
                                            said(
                                                t(`name.${code}`),
                                                t(`now.${next}`),
                                            );
                                            if (next === 'CHOSEN' && !people)
                                                onPeople(code);
                                        },
                                        onError: (error) =>
                                            gooeyToast.error(
                                                t('notChanged'),
                                                message(error),
                                            ),
                                    },
                                )
                            }
                        />
                    </li>
                );
            })}
        </ul>
    );
}
