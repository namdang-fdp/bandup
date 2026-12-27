'use client';

import { useTranslations } from 'next-intl';
import { FormError } from '@/components/form-error';
import { IconTile, skillLooks } from '@/components/exam/exam-labels';
import { Note } from '@/components/note';
import { OpenPage } from '@/components/open-page';
import { Card } from '@/components/ui/card';
import { MorphButton } from '@/components/ui/morph-button';
import { Workspace } from '@/components/workspace';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import type { MockExamLobby } from '../../api/mock-exams';
import {
    useLobby,
    useRunningExam,
    useStartExam,
} from '../../hooks/use-mock-exam';
import { AccessNote } from './access-note';
import { RunningExam } from './running-exam';
import { SoundCheck } from './sound-check';

const rules = ['clock', 'order', 'audio', 'close', 'answers'] as const;

/** What awaits the learner, the last calm moment before the clock starts. */
export function Lobby({ testId }: { testId: string }) {
    const t = useTranslations('mockExam');
    const lobby = useLobby(testId);
    return (
        <OpenPage
            query={lobby}
            back={{ href: '/mock-exams', text: t('title') }}
        >
            {(data) => <Ready lobby={data} />}
        </OpenPage>
    );
}

function Ready({ lobby }: { lobby: MockExamLobby }) {
    const t = useTranslations('mockExam');
    const content = useTranslations('content');
    const message = useErrorMessage();
    const running = useRunningExam();
    const start = useStartExam();
    const minutes = (seconds: number) =>
        content('view.minutes', { count: Math.round(seconds / 60) });
    const total = lobby.papers.reduce((sum, { seconds }) => sum + seconds, 0);
    const action = (
        <div className="grid gap-3">
            <FormError>{start.error && message(start.error)}</FormError>
            <MorphButton
                size="lg"
                className="w-full"
                disabled={!!running.data}
                // The next page is still loading after the exam exists.
                phase={start.isPending || start.isSuccess ? 'busy' : 'idle'}
                busyLabel={t('lobby.starting')}
                onClick={() => start.mutate(lobby.testId)}
            >
                {t('lobby.start')}
            </MorphButton>
        </div>
    );
    return (
        <Workspace
            title={lobby.testTitle}
            description={`${lobby.examCode} · ${t('lobby.total', { minutes: Math.round(total / 60) })}`}
            back={{ href: '/mock-exams', text: t('title') }}
        >
            <RunningExam />
            <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
                <div className="grid min-w-0 gap-5">
                    <Card className="gap-0 px-5 py-2 md:px-7">
                        <h2 className="sr-only">{t('lobby.parts')}</h2>
                        <ol>
                            {lobby.papers.map((paper) => (
                                <li
                                    key={paper.skill}
                                    className="flex items-center gap-4 py-4 not-first:border-t"
                                >
                                    <IconTile {...skillLooks[paper.skill]} />
                                    <span className="min-w-0 flex-1">
                                        <span className="block text-lg leading-snug font-extrabold">
                                            {content(`skill.${paper.skill}`)}
                                        </span>
                                        <span className="text-muted-foreground block text-sm font-semibold">
                                            {t(
                                                paper.skill === 'WRITING' ||
                                                    paper.skill === 'SPEAKING'
                                                    ? 'lobby.sections'
                                                    : 'lobby.questions',
                                                {
                                                    parts: paper.parts,
                                                    questions: paper.questions,
                                                },
                                            )}
                                        </span>
                                    </span>
                                    <span className="font-extrabold tabular-nums">
                                        {minutes(paper.seconds)}
                                    </span>
                                </li>
                            ))}
                        </ol>
                    </Card>
                    <Card className="gap-3 px-5 py-5 md:px-7">
                        <h2 className="text-2xl">{t('lobby.rulesTitle')}</h2>
                        <ul className="grid list-disc gap-2 pl-5 font-medium">
                            {rules.map((rule) => (
                                <li key={rule}>
                                    {t(`lobby.rules.${rule}`, {
                                        seconds: lobby.breakSeconds,
                                    })}
                                </li>
                            ))}
                            <li>
                                {t('lobby.rules.speaking', {
                                    hours: Math.round(
                                        lobby.speakingWindowSeconds / 3600,
                                    ),
                                })}
                            </li>
                        </ul>
                    </Card>
                </div>
                <div className="grid gap-5">
                    <Card className="gap-4 px-5 py-5">
                        <h2 className="font-sans text-lg font-extrabold">
                            {t('lobby.sound.title')}
                        </h2>
                        <SoundCheck />
                    </Card>
                    {lobby.takenBefore && (
                        <Note title={t('takenBefore.title')}>
                            {t('takenBefore.text')}
                        </Note>
                    )}
                    <AccessNote access={lobby.speaking} />
                    <div className="max-lg:hidden">{action}</div>
                </div>
            </div>
            <div className="bg-background/95 sticky bottom-0 z-10 -mx-4 px-4 py-3 md:-mx-8 md:px-8 lg:hidden">
                {action}
            </div>
        </Workspace>
    );
}
