import { useTranslations } from 'next-intl';
import { Picture } from '@/components/covers/picture';
import { PartDrawing } from '@/components/covers/test-cover';
import type { ExamCode } from '@/lib/exam/exam-structure';
import { cn } from '@/lib/utils';
import { usePartText } from '../hooks/use-part-text';
import type { Unit } from '../utils/parts';

/** A picture for each part, side by side, with what they are and whether they were done. */
export function UnitCover({
    unit: { test, parts, done, score },
    className,
}: {
    unit: Unit;
    className?: string;
}) {
    const t = useTranslations('practice.list');
    const { labelOf } = usePartText();
    return (
        <div
            className={cn(
                'relative flex aspect-video overflow-hidden',
                className,
            )}
        >
            {parts.map((part) => (
                <span
                    key={part.sectionId}
                    className="border-card relative flex-1 overflow-hidden not-first:border-l-4"
                >
                    <PartDrawing part={part} />
                    {parts.length === 1 && <Picture url={test.coverUrl} />}
                </span>
            ))}
            <span className="bg-card absolute bottom-3 left-3 rounded-full px-3 py-0.5 text-sm font-extrabold">
                {labelOf(parts)}
            </span>
            {done && (
                <span className="bg-success-soft text-success absolute right-3 bottom-3 rounded-full px-3 py-0.5 text-sm font-extrabold tabular-nums">
                    {score
                        ? t('doneScore', { score: `${score.raw}/${score.max}` })
                        : t('done')}
                </span>
            )}
        </div>
    );
}

/** One card to start from. The whole card is its button. */
export function PartCard({
    unit,
    examCode,
    onOpen,
}: {
    unit: Unit;
    examCode: ExamCode;
    onOpen: () => void;
}) {
    const { labelOf, minutes, titles, types } = usePartText();
    const { names, test } = titles(unit);
    return (
        <article className="group bg-card focus-within:ring-ring/50 relative flex h-full flex-col overflow-hidden rounded-3xl shadow-sm transition-shadow focus-within:ring-[3px] hover:shadow-lg">
            <UnitCover unit={unit} />
            <div className="grid content-start gap-1 px-5 pt-4 pb-5">
                <h3 className="group-hover:text-brand-text font-sans text-lg leading-snug font-extrabold break-words">
                    <button
                        type="button"
                        onClick={onOpen}
                        className="cursor-pointer text-left outline-none after:absolute after:inset-0"
                    >
                        <span className="sr-only">{labelOf(unit.parts)}: </span>
                        {names.map((name, i) => (
                            <span key={i} className="block">
                                {name}
                            </span>
                        ))}
                    </button>
                </h3>
                <p className="text-muted-foreground text-sm font-semibold">
                    {[minutes(examCode, unit.parts), test]
                        .filter(Boolean)
                        .join(' · ')}
                </p>
                <p className="text-muted-foreground text-sm font-semibold">
                    {types(unit)}
                </p>
            </div>
        </article>
    );
}
