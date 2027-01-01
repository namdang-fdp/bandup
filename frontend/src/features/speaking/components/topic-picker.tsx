import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { CoverCard } from '@/components/cover-card';
import { PartDrawing } from '@/components/covers/test-cover';
import { exams, known, useListFilters } from '@/components/list-filters';
import { Segments } from '@/components/segments';
import { Shelf, ShelfItem, shelfSize } from '@/components/shelf';
import { SuggestionCard } from '@/components/suggestion-card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useAccount } from '@/lib/auth/use-account';
import { topics as subjects } from '@/lib/exam/exam-structure';
import { useSessions, useSpeakingParts } from '../hooks/use-sessions';
import { topicsOf, type SpeakingTopic } from '../utils/topics';
import { useSpeakingUses } from './uses-note';

const parts = ['1', '2', '3'] as const;
const modes = ['PRACTICE', 'EXAM'] as const;

const subjectOf = ({ topic }: SpeakingTopic) => topic ?? 'OTHER';

/** What to talk about: one suggestion, then rows by subject, or by part where no subject is known. */
export function TopicPicker() {
    const t = useTranslations('speaking.home');
    const subjectName = useTranslations('content.topic');
    const goal = useAccount().profile.targetExam;
    const filters = useListFilters();
    const { params, filter } = filters;
    const exam =
        known(params.get('exam'), exams) ??
        known(goal ?? null, exams) ??
        'IELTS';
    const mode = known(params.get('mode'), modes) ?? 'PRACTICE';
    const part = known(params.get('part'), parts);
    const tests = useSpeakingParts(exam);
    const sessions = useSessions(0, 50);
    const { trying } = useSpeakingUses();
    const topics = topicsOf(tests.data ?? [], exam);
    // VSTEP has no subjects.
    const filed = topics.some(({ topic }) => topic);
    const about = filed ? known(params.get('topic'), subjects) : undefined;
    const rows = filed
        ? subjects.map((code) => ({
              key: code,
              name: subjectName(code),
              filter: { topic: code },
              own: topics.filter((topic) => subjectOf(topic) === code),
          }))
        : parts.map((number) => ({
              key: number,
              name: t(`${exam}.${number}`),
              filter: { part: number },
              own: topics.filter((topic) => topic.part === Number(number)),
          }));
    // A session without a grade is one in which nothing was said.
    const spoken = new Set(
        sessions.data?.data
            .filter(({ grading }) => grading !== null)
            .map(({ testId }) => testId),
    );
    const address = (testId: string, sectionId?: string) => {
        const query = new URLSearchParams({
            test: testId,
            ...(sectionId && { part: sectionId }),
            mode,
            step: 'examiner',
            from: 'speaking',
        });
        return `/speaking/new?${query}`;
    };
    const card = (topic: SpeakingTopic) => (
        <Topic
            topic={topic}
            href={address(topic.testId, topic.sectionId)}
            spoken={spoken.has(topic.testId)}
        />
    );
    return (
        <>
            <div className="flex flex-wrap items-center gap-3">
                <Segments
                    label={t('examLabel')}
                    value={exam}
                    items={exams.map((code) => ({ value: code, text: code }))}
                    onChange={(next) =>
                        filter({ exam: next, topic: undefined })
                    }
                />
                <Segments
                    label={t('modeLabel')}
                    value={mode}
                    items={modes.map((value) => ({
                        value,
                        text: t(`mode.${value}`),
                    }))}
                    onChange={(next) =>
                        filter({
                            mode: next === 'PRACTICE' ? undefined : next,
                        })
                    }
                />
                <Segments
                    className="md:ml-auto"
                    label={t('partLabel')}
                    value={part ?? 'all'}
                    items={(['all', ...parts] as const).map((value) => ({
                        value,
                        text:
                            value === 'all'
                                ? t('all')
                                : t('part', { part: value }),
                    }))}
                    onChange={(next) =>
                        filter({ part: next === 'all' ? undefined : next })
                    }
                />
            </div>
            {tests.isPending || sessions.isPending ? (
                <Skeleton aria-busy className="h-56 rounded-3xl" />
            ) : !topics.length ? (
                // Without the names of the parts the steps still lead into the room.
                <Button size="lg" className="justify-self-start" asChild>
                    <Link href="/speaking/new">{t('start')}</Link>
                </Button>
            ) : part || about ? (
                <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                    {topics
                        .filter(
                            (topic) =>
                                (!part || topic.part === Number(part)) &&
                                (!about || subjectOf(topic) === about),
                        )
                        .map((topic) => (
                            <li key={topic.sectionId} className="min-w-0">
                                {card(topic)}
                            </li>
                        ))}
                </ul>
            ) : (
                <>
                    <Suggested
                        exam={exam}
                        topics={topics}
                        spoken={spoken}
                        address={address}
                        full={!trying}
                    />
                    {rows.map(
                        ({ key, name, filter, own }) =>
                            own.length > 0 && (
                                <Row
                                    key={key}
                                    name={name}
                                    href={`/speaking?${new URLSearchParams({ exam, ...filter, ...(mode === 'EXAM' && { mode }) })}`}
                                    topics={own}
                                    card={card}
                                />
                            ),
                    )}
                </>
            )}
        </>
    );
}

function Row({
    name,
    href,
    topics,
    card,
}: {
    name: string;
    href: string;
    topics: SpeakingTopic[];
    card: (topic: SpeakingTopic) => React.ReactNode;
}) {
    const t = useTranslations('speaking.home');
    const seeAll = useTranslations('shelf')('seeAll');
    return (
        <Shelf
            name={name}
            count={t('count', { count: topics.length })}
            action={
                <Button variant="link" className="px-2" asChild>
                    <Link href={href} aria-label={`${seeAll}: ${name}`}>
                        {seeAll}
                    </Link>
                </Button>
            }
        >
            {topics.slice(0, shelfSize).map((topic) => (
                <ShelfItem key={topic.sectionId}>{card(topic)}</ShelfItem>
            ))}
        </Shelf>
    );
}

const art = ({ sectionId, topic }: SpeakingTopic) => (
    <PartDrawing part={{ sectionId, topic, skill: 'SPEAKING' }} />
);

function useMinutes() {
    const content = useTranslations('content');
    return (seconds: number | null) =>
        seconds
            ? content('view.minutes', { count: Math.round(seconds / 60) })
            : undefined;
}

function Topic({
    topic,
    href,
    spoken,
}: {
    topic: SpeakingTopic;
    href: string;
    spoken: boolean;
}) {
    const t = useTranslations('speaking.home');
    const minutes = useMinutes();
    return (
        <CoverCard
            href={href}
            art={art(topic)}
            pill={t('part', { part: String(topic.part) })}
            // Sessions only tell which test, not which part of it.
            badge={spoken ? { text: t('spoken'), done: true } : undefined}
            title={topic.title}
            lines={[minutes(topic.seconds)]}
        />
    );
}

function Suggested({
    exam,
    topics,
    spoken,
    address,
    full,
}: {
    exam: 'IELTS' | 'VSTEP';
    topics: SpeakingTopic[];
    spoken: Set<string>;
    address: (testId: string, sectionId?: string) => string;
    /** Whether the plan allows all parts in one session. */
    full: boolean;
}) {
    const t = useTranslations('speaking.home');
    const minutes = useMinutes();
    const router = useRouter();
    const [step, setStep] = useState(0);
    const fresh = topics.filter((topic) => !spoken.has(topic.testId));
    const list = fresh.length ? fresh : topics;
    const topic = list[step % list.length];
    // Only a test with all three parts can be spoken as a whole.
    const whole = [...new Set(topics.map(({ testId }) => testId))].filter(
        (id) => topics.filter(({ testId }) => testId === id).length === 3,
    );
    return (
        <SuggestionCard
            heading={t('suggested')}
            art={art(topic)}
            title={topic.title}
            meta={[
                t(`${exam}.${topic.part as 1 | 2 | 3}`),
                minutes(topic.seconds),
            ]
                .filter(Boolean)
                .join(' · ')}
            action={
                <>
                    <Button size="lg" asChild>
                        <Link href={address(topic.testId, topic.sectionId)}>
                            {t('enter')}
                        </Link>
                    </Button>
                    {full && whole.length > 0 && (
                        <Button
                            size="lg"
                            variant="outline"
                            onClick={() =>
                                router.push(
                                    address(
                                        whole[
                                            Math.floor(
                                                Math.random() * whole.length,
                                            )
                                        ],
                                    ),
                                )
                            }
                        >
                            {t('full')}
                        </Button>
                    )}
                </>
            }
            another={list.length > 1 ? () => setStep(step + 1) : undefined}
            anotherText={t('another')}
        />
    );
}
