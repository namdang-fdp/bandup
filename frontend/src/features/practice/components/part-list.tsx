import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import type {
    AttemptResult as Result,
    Paper,
    PaperSection,
} from '../api/attempts';
import { useAttemptText } from '../hooks/use-attempt-text';
import { essaysOf, stateOf } from '../utils/gradings';
import { plain, type Mark } from '../utils/marks';
import { countWords, questionsOf } from '../utils/questions';
import { EssayGrading } from './essay-grading';
import { Numbers } from './question-bar';

/** Every part of what was handed in, with the way to each question and to the grading of essays. */
export function PartList({
    result,
    paper: { sections },
    offline,
    marks,
}: {
    result: Result;
    paper: Paper;
    offline: boolean;
    marks: Map<string, Mark>;
}) {
    const text = useAttemptText();
    const several = new Set(sections.map(({ skill }) => skill)).size > 1;
    return (
        <Card className="gap-0 px-5 py-1 md:px-7">
            {sections.map((section) => (
                <PartRow
                    key={section.id}
                    section={section}
                    name={text.part(section.partCode, several)}
                    result={result}
                    offline={offline}
                    marks={marks}
                    hrefOf={(question) =>
                        `/attempts/${result.attemptId}/review?part=${section.partCode}#q-${question}`
                    }
                />
            ))}
        </Card>
    );
}

function PartRow({
    section,
    name,
    result,
    offline,
    marks,
    hrefOf,
}: {
    section: PaperSection;
    name: string;
    result: Result;
    offline: boolean;
    marks: Map<string, Mark>;
    hrefOf: (question: string) => string;
}) {
    const t = useTranslations('practice');
    const score = result.scores.find((one) => one.sectionId === section.id);
    const before = result.previous.find((one) => one.sectionId === section.id);
    const items = questionsOf(section);
    if (section.skill === 'WRITING')
        return <EssayRow {...{ section, name, result, offline, hrefOf }} />;
    return (
        <section className={cn(row, 'md:grid-cols-[9rem_minmax(0,1fr)_auto]')}>
            <h3 className="font-sans text-base font-extrabold">{name}</h3>
            <div className="max-md:order-last max-md:col-span-2">
                <Numbers items={items} looks={marks} hrefOf={hrefOf} />
            </div>
            {score && (
                <p className="font-extrabold tabular-nums">
                    {t('marks', {
                        marks: `${plain(score.rawScore)}/${plain(score.maxScore)}`,
                    })}
                </p>
            )}
            {score && before && (
                <p className="text-muted-foreground order-last col-span-full text-sm font-semibold tabular-nums">
                    {t('result.before', {
                        before: `${plain(before.rawScore)}/${plain(score.maxScore)}`,
                        now: `${plain(score.rawScore)}/${plain(score.maxScore)}`,
                    })}
                </p>
            )}
        </section>
    );
}

const row =
    'grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-3 py-4 not-first:border-t';

function EssayRow({
    section,
    name,
    result,
    offline,
    hrefOf,
}: {
    section: PaperSection;
    name: string;
    result: Result;
    offline: boolean;
    hrefOf: (question: string) => string;
}) {
    const t = useTranslations('practice');
    const type = useTranslations('content.type');
    const [{ id, group }] = questionsOf(section);
    const essay = essaysOf(result).find(({ questionId }) => questionId === id)!;
    const graded = stateOf(essay) === 'graded';
    const words = t('attempt.words', { count: countWords(essay.text ?? '') });
    return (
        <section
            className={cn(
                row,
                'grid-cols-[auto_minmax(0,1fr)] md:grid-cols-[9rem_minmax(0,1fr)_auto]',
            )}
        >
            <h3 className="font-sans text-base font-extrabold">{name}</h3>
            <p className="text-muted-foreground text-right font-semibold md:text-left">
                {`${type(group.questionType)} · ${words}`}
            </p>
            <EssayGrading result={result} question={essay} offline={offline}>
                <Button variant={graded ? 'default' : 'secondary'} asChild>
                    <Link href={hrefOf(id)}>
                        {t(graded ? 'grading.feedback' : 'result.read')}
                    </Link>
                </Button>
            </EssayGrading>
        </section>
    );
}
