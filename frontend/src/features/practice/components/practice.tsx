'use client';

import { Search } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, useSyncExternalStore } from 'react';
import { chip, skillLooks } from '@/components/exam/exam-labels';
import { known, useListFilters } from '@/components/list-filters';
import { ListState } from '@/components/list-state';
import { Segments } from '@/components/segments';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Toggle } from '@/components/ui/toggle';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { Workspace } from '@/components/workspace';
import { useAccount } from '@/lib/auth/use-account';
import { partsOf, type ExamCode, type Skill } from '@/lib/exam/exam-structure';
import { cn } from '@/lib/utils';
import type { TestParts } from '../api/attempts';
import { useParts, useTakenParts } from '../hooks/use-attempts';
import { usePartText } from '../hooks/use-part-text';
import {
    matches,
    numberOfPart,
    takenBy,
    unitKey,
    unitsOf,
    type Unit,
} from '../utils/parts';
import { PartCard } from './part-card';
import { Shelves, Today, Unfinished } from './practice-all';
import { StartDialog } from './start-dialog';

const exams: ExamCode[] = ['IELTS', 'VSTEP'];
/** Speaking has a room of its own. */
const skills: Skill[] = ['LISTENING', 'READING', 'WRITING'];

/** Choosing parts to practise. Each card is exactly what was chosen. */
export function Practice() {
    const t = useTranslations('practice');
    const content = useTranslations('content');
    const goal = useAccount().profile.targetExam;
    const filters = useListFilters();
    const { params } = filters;
    // One exam at a time: its parts are the buttons.
    const fallback: ExamCode = goal ?? 'IELTS';
    const exam = known(params.get('exam'), exams) ?? fallback;
    const skill = known(params.get('skill'), skills);
    const tests = useParts(exam);
    const taken = takenBy(useTakenParts().data ?? []);
    const [opened, open] = useState<Unit>();
    /** Another exam or skill starts without the filters of the one before. */
    const go = (nextExam: ExamCode, nextSkill: Skill | undefined) =>
        filters.clear({
            ...(nextExam !== fallback && { exam: nextExam }),
            ...(nextSkill && { skill: nextSkill }),
        });
    const other = exams.find((code) => code !== exam)!;
    return (
        <Workspace
            title={t('title')}
            intro="PRACTICE"
            wide
            actions={
                <Segments
                    label={content('list.exam')}
                    value={exam}
                    items={exams.map((code) => ({ value: code, text: code }))}
                    onChange={(next) => go(next, skill)}
                />
            }
        >
            <Tabs
                value={skill ?? 'ALL'}
                onValueChange={(next) =>
                    go(exam, known(next, skills) ?? undefined)
                }
                className="min-w-0 gap-6"
            >
                <TabsList
                    aria-label={t('list.skill')}
                    className="justify-self-start"
                >
                    <TabsTrigger value="ALL">{content('list.all')}</TabsTrigger>
                    {skills.map((code) => {
                        const { icon: Icon } = skillLooks[code];
                        return (
                            <TabsTrigger key={code} value={code}>
                                <Icon aria-hidden className="max-md:hidden" />
                                {content(`skill.${code}`)}
                            </TabsTrigger>
                        );
                    })}
                </TabsList>
                <TabsContent
                    value={skill ?? 'ALL'}
                    className="grid min-w-0 gap-6"
                >
                    {!skill && <Unfinished />}
                    <ListState query={tests}>
                        {(data) =>
                            !data.some((test) =>
                                test.parts.some(
                                    (part) => !skill || part.skill === skill,
                                ),
                            ) ? (
                                <Empty
                                    text={
                                        skill
                                            ? t('list.noneOfSkill', {
                                                  exam,
                                                  skill: content(
                                                      `skill.${skill}`,
                                                  ),
                                              })
                                            : t('list.noExam', { exam })
                                    }
                                    action={t('list.seeExam', { exam: other })}
                                    onClick={() => go(other, skill)}
                                />
                            ) : skill ? (
                                <ByPart
                                    // A search still waiting belongs to the list it was typed in.
                                    key={`${exam} ${skill}`}
                                    tests={data}
                                    taken={taken}
                                    examCode={exam}
                                    skill={skill}
                                    filters={filters}
                                    onOpen={open}
                                    onReset={() => go(exam, skill)}
                                />
                            ) : (
                                <>
                                    <Today
                                        key={exam}
                                        tests={data}
                                        taken={taken}
                                        examCode={exam}
                                        onOpen={open}
                                    />
                                    <Shelves
                                        tests={data}
                                        taken={taken}
                                        examCode={exam}
                                        onOpen={open}
                                        onSeeAll={(next) => {
                                            go(exam, next);
                                            window.scrollTo(0, 0);
                                        }}
                                    />
                                </>
                            )
                        }
                    </ListState>
                </TabsContent>
            </Tabs>
            {opened && (
                <StartDialog
                    key={unitKey(opened)}
                    unit={opened}
                    examCode={exam}
                    onClose={() => open(undefined)}
                />
            )}
        </Workspace>
    );
}

function Empty({
    text,
    action,
    onClick,
}: {
    text: string;
    action: string;
    onClick: () => void;
}) {
    return (
        <Card className="items-center gap-4 px-6 py-12 text-center">
            <p className="text-lg font-bold">{text}</p>
            <Button variant="outline" onClick={onClick}>
                {action}
            </Button>
        </Card>
    );
}

/** What this device remembers, or nothing when it may not. */
function useStored(key: string) {
    return useSyncExternalStore(
        () => () => {},
        () => {
            try {
                return localStorage.getItem(key);
            } catch {
                return null;
            }
        },
        () => null,
    );
}

/** The parts of one skill as buttons, and a card for what they choose. */
function ByPart({
    tests,
    taken,
    examCode,
    skill,
    filters,
    onOpen,
    onReset,
}: {
    tests: TestParts[];
    taken: ReturnType<typeof takenBy>;
    examCode: ExamCode;
    skill: Skill;
    filters: ReturnType<typeof useListFilters>;
    onOpen: (unit: Unit) => void;
    /** Drops the search and the filters. */
    onReset: () => void;
}) {
    const t = useTranslations('practice.list');
    const content = useTranslations('content');
    const text = usePartText();
    const all = partsOf(examCode)
        .filter((part) => part.skill === skill)
        .map(({ code }) => numberOfPart(code));
    const key = `bandup.parts.${examCode}.${skill}`;
    const stored = useStored(key);
    const { params, title } = filters;
    const asked = (params.get('parts') ?? stored ?? '').split(',').map(Number);
    const chosen = all.filter((number) => asked.includes(number));
    const choose = (next: number[]) => {
        const value = all.filter((number) => next.includes(number)).join();
        try {
            localStorage.setItem(key, value);
        } catch {
            // The address still holds it.
        }
        filters.filter({ parts: value || undefined });
    };
    const types = [
        ...new Set(
            tests.flatMap((test) =>
                test.parts
                    .filter((part) => part.skill === skill)
                    .flatMap((part) => part.questionTypes),
            ),
        ),
    ].sort((a, b) => content(`type.${a}`).localeCompare(content(`type.${b}`)));
    const type = known(params.get('type'), types);
    const units = unitsOf(tests, skill, chosen, taken).filter((unit) =>
        matches(unit, title, type),
    );
    return (
        <>
            <div className="flex flex-wrap items-center gap-3">
                <div
                    role="group"
                    aria-label={t('chooseParts')}
                    className="flex flex-wrap gap-2"
                >
                    <ToggleGroup
                        type="multiple"
                        value={chosen.map(String)}
                        onValueChange={(next) => choose(next.map(Number))}
                        className="flex-wrap gap-2"
                    >
                        {all.map((number) => (
                            <ToggleGroupItem
                                key={number}
                                value={String(number)}
                                className={cn(chip, 'h-11')}
                            >
                                {text.label(skill, [number])}
                            </ToggleGroupItem>
                        ))}
                    </ToggleGroup>
                    <Toggle
                        pressed={chosen.length === all.length}
                        onPressedChange={(on) => choose(on ? all : [])}
                        className={cn(chip, 'h-11')}
                    >
                        {t('whole')}
                    </Toggle>
                </div>
                <Select
                    value={type ?? 'ALL'}
                    onValueChange={(next) =>
                        filters.filter({
                            type: next === 'ALL' ? undefined : next,
                        })
                    }
                >
                    <SelectTrigger
                        aria-label={t('types')}
                        className="bg-card h-11! rounded-full max-md:w-full md:ml-auto"
                    >
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent align="end">
                        <SelectItem value="ALL">{t('anyType')}</SelectItem>
                        {types.map((code) => (
                            <SelectItem key={code} value={code}>
                                {content(`type.${code}`)}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
                <div
                    role="search"
                    className="bg-card focus-within:ring-ring/50 flex h-11 items-center rounded-full pl-4 shadow-sm focus-within:ring-[3px] max-md:w-full"
                >
                    <Search
                        aria-hidden
                        className="text-muted-foreground size-5 shrink-0"
                    />
                    <Input
                        type="search"
                        value={filters.typed}
                        maxLength={200}
                        aria-label={t('search')}
                        placeholder={t('search')}
                        className="h-full min-w-0 flex-1 rounded-full border-0 bg-transparent px-3 focus-visible:ring-0 md:w-48"
                        onChange={({ target }) => filters.search(target.value)}
                    />
                </div>
            </div>
            <p role="status" className="sr-only">
                {t('count', { count: units.length })}
            </p>
            {units.length ? (
                <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                    {units.map((unit) => (
                        <li key={unitKey(unit)} className="min-w-0">
                            <PartCard
                                unit={unit}
                                examCode={examCode}
                                onOpen={() => onOpen(unit)}
                            />
                        </li>
                    ))}
                </ul>
            ) : (
                <Empty
                    text={content('list.noMatch')}
                    action={content('list.clear')}
                    onClick={() => {
                        choose([]);
                        onReset();
                    }}
                />
            )}
        </>
    );
}
