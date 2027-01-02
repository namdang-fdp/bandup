import { useTranslations } from 'next-intl';
import { chip } from '@/components/exam/exam-labels';
import { known, useListFilters } from '@/components/list-filters';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { Workspace } from '@/components/workspace';
import type { SharedDeckSummary } from '../api/decks';
import { useSharedDecks } from '../hooks/use-decks';
import {
    goalOf,
    groupOf,
    groupsOf,
    levelsOf,
    topicsOf,
    type Goal,
    type Group,
} from '../utils/shelves';
import { BothLists, Empty, Tiles } from './discover';

type Kind = NonNullable<SharedDeckSummary['kind']>;
type ShelfCode = NonNullable<SharedDeckSummary['shelf']>;
const intoView = (section: HTMLElement | null) => section?.scrollIntoView();

/** Every deck for one goal, in groups. */
export function GoalPage({ goal }: { goal: Goal }) {
    const t = useTranslations('vocabulary');
    const content = useTranslations('content');
    const { params, filter } = useListFilters();
    const count = useSharedDecks().data?.filter(
        (deck) => goalOf(deck) === goal,
    ).length;
    const groups = groupsOf(goal);
    const grouped = groups.length > 1;
    const name = (group: Group) =>
        goal === 'BOOKS'
            ? t(`discover.kind.${group as Kind}`)
            : t(`discover.shelf.${group as ShelfCode}`);
    return (
        <Workspace
            title={t(`discover.goal.${goal}`)}
            description={[
                count && t('discover.count', { count }),
                t(`discover.goalText.${goal}`),
            ]
                .filter(Boolean)
                .join(' · ')}
            back={{ href: '/decks', text: t('title') }}
            wide
        >
            <BothLists>
                {({ shared }, preview) => {
                    const all = shared.filter((deck) => goalOf(deck) === goal);
                    if (!all.length) return <Empty>{t('shared.empty')}</Empty>;
                    const levels = levelsOf(all);
                    const topics = topicsOf(all);
                    const level = known(params.get('level'), levels);
                    const topic = known(params.get('topic'), topics);
                    // The decks of books have topics instead of levels.
                    const byTopic = goal === 'BOOKS';
                    const decks = all.filter((deck) =>
                        byTopic
                            ? !topic || deck.topic === topic
                            : !level || deck.level === level,
                    );
                    return (
                        <>
                            {byTopic ? (
                                <Chips
                                    name={t('discover.topics')}
                                    all={t('discover.allTopics')}
                                    value={topic}
                                    options={topics.map((code) => ({
                                        code,
                                        text: content(`topic.${code}`),
                                    }))}
                                    onChange={(next) => filter({ topic: next })}
                                />
                            ) : (
                                <Chips
                                    name={t('discover.level')}
                                    all={t('discover.allLevels')}
                                    value={level}
                                    options={levels.map((code) => ({
                                        code,
                                        text: `${code} · ${all.filter((deck) => deck.level === code).length}`,
                                    }))}
                                    onChange={(next) => filter({ level: next })}
                                />
                            )}
                            <p role="status" className="sr-only">
                                {t('discover.count', { count: decks.length })}
                            </p>
                            {grouped ? (
                                groups.map((group) => {
                                    const some = decks.filter(
                                        (deck) => groupOf(deck) === group,
                                    );
                                    return some.length ? (
                                        <section
                                            key={group}
                                            ref={
                                                params.get('group') === group
                                                    ? intoView
                                                    : undefined
                                            }
                                            className="grid scroll-mt-6 gap-3"
                                        >
                                            <div className="flex flex-wrap items-baseline gap-x-3">
                                                <h2 className="text-2xl">
                                                    {name(group)}
                                                </h2>
                                                <span className="text-muted-foreground text-sm font-semibold">
                                                    {t('discover.count', {
                                                        count: some.length,
                                                    })}
                                                </span>
                                            </div>
                                            <Tiles
                                                decks={some}
                                                heading="h3"
                                                preview={preview}
                                            />
                                        </section>
                                    ) : null;
                                })
                            ) : (
                                <Tiles
                                    // The page has said "B1" already.
                                    decks={decks.map((deck) => ({
                                        ...deck,
                                        title: deck.title.replace(/^B1 · /, ''),
                                    }))}
                                    preview={preview}
                                />
                            )}
                        </>
                    );
                }}
            </BothLists>
        </Workspace>
    );
}

/** Nothing when there is only one to choose. */
function Chips({
    name,
    all,
    value,
    options,
    onChange,
}: {
    name: string;
    all: string;
    value?: string;
    options: { code: string; text: string }[];
    onChange: (value?: string) => void;
}) {
    if (options.length < 2) return null;
    return (
        <ToggleGroup
            type="single"
            aria-label={name}
            value={value ?? 'ALL'}
            onValueChange={(next) =>
                onChange(next === 'ALL' ? undefined : next || undefined)
            }
            className="flex-wrap justify-start gap-2"
        >
            {[{ code: 'ALL', text: all }, ...options].map(({ code, text }) => (
                <ToggleGroupItem key={code} value={code} className={chip}>
                    {text}
                </ToggleGroupItem>
            ))}
        </ToggleGroup>
    );
}
