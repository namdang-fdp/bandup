import { Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { ListState } from '@/components/list-state';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { cn } from '@/lib/utils';
import type { ExaminerInfo } from '../../api/speaking';
import { useExaminers } from '../../hooks/use-examiners';
import { usePreferences } from '../../utils/preferences';
import { Portrait } from '../portrait';
import { BU, chosenExaminer } from './choices';
import { Tick } from './step-topic';

/** Whom to talk to. */
export function StepExaminer() {
    const t = useTranslations('speaking.setup');
    const examiners = useExaminers();
    const { examinerId, prefer } = usePreferences();
    return (
        <ListState query={examiners}>
            {({ examiners: all, left }) => {
                const ready = all.filter(({ status }) => status === 'READY');
                const chosen = chosenExaminer(all, examinerId)?.id ?? BU;
                return (
                    <RadioGroup
                        value={chosen}
                        // The voice belongs to the face, until the learner says otherwise.
                        onValueChange={(next) =>
                            prefer({ examinerId: next, voice: null })
                        }
                        aria-label={t('examiner')}
                        className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5"
                    >
                        {ready.map((examiner) => (
                            <Face
                                key={examiner.id}
                                value={examiner.id}
                                name={examiner.name}
                                examiner={examiner}
                                on={chosen === examiner.id}
                            />
                        ))}
                        <Face
                            value={BU}
                            name={t('bu')}
                            examiner={null}
                            on={chosen === BU}
                        />
                        {left > 0 && (
                            <Link
                                href="/speaking/examiners?new=1"
                                className="text-muted-foreground hover:border-ring hover:text-brand-text focus-visible:ring-ring/50 border-input grid aspect-[3/4] place-content-center justify-items-center gap-2 rounded-3xl border-[3px] border-dashed text-center font-bold transition-colors outline-none focus-visible:ring-[3px]"
                            >
                                <Plus aria-hidden className="size-8" />
                                {t('makeOwn')}
                            </Link>
                        )}
                    </RadioGroup>
                );
            }}
        </ListState>
    );
}

function Face({
    value,
    name,
    examiner,
    on,
}: {
    value: string;
    name: string;
    examiner: ExaminerInfo | null;
    on: boolean;
}) {
    return (
        <label
            className={cn(
                'has-focus-visible:ring-ring/50 relative block aspect-[3/4] cursor-pointer overflow-hidden rounded-3xl border-[3px] border-transparent shadow-sm transition-[border-color,translate,box-shadow] duration-200 has-focus-visible:ring-[3px] motion-safe:hover:-translate-y-0.5',
                on && 'border-skill-speaking shadow-lg',
            )}
        >
            <Portrait examiner={examiner} />
            <span className="bg-card/90 absolute inset-x-2.5 bottom-2.5 truncate rounded-2xl px-3 py-2 text-center font-extrabold backdrop-blur-sm">
                {name}
            </span>
            <RadioGroupItem
                value={value}
                aria-label={name}
                className="sr-only"
            />
            <Tick on={on} />
        </label>
    );
}
