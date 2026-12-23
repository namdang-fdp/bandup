import {
    BookOpen,
    FileText,
    Headphones,
    Layers,
    Mic,
    PenLine,
    type LucideIcon,
} from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import type { ManagedTest, TestDraft } from '../api/tests';
import type { Skill } from '../utils/exam-structure';

/** One of a few short choices, inside a ToggleGroup. */
export const chip =
    'h-10 flex-none gap-2 rounded-full border-2 border-input bg-card px-4 text-sm font-bold first:rounded-full last:rounded-full hover:border-ring hover:bg-accent hover:text-foreground data-[state=on]:border-primary data-[state=on]:bg-primary data-[state=on]:text-primary-foreground';

export const skillLooks: Record<Skill, { icon: LucideIcon; color: string }> = {
    LISTENING: {
        icon: Headphones,
        color: 'bg-skill-listening-soft text-skill-listening',
    },
    READING: {
        icon: BookOpen,
        color: 'bg-skill-reading-soft text-skill-reading',
    },
    WRITING: {
        icon: PenLine,
        color: 'bg-skill-writing-soft text-skill-writing',
    },
    SPEAKING: {
        icon: Mic,
        color: 'bg-skill-speaking-soft text-skill-speaking',
    },
};
export const kindLooks = {
    FULL: { icon: Layers, color: 'bg-brand-soft text-brand-text' },
    PART: { icon: FileText, color: 'bg-warning-soft text-warning' },
};

export function IconTile({
    icon: Icon,
    color,
}: {
    icon: LucideIcon;
    color: string;
}) {
    return (
        <span
            className={cn(
                'grid size-9 shrink-0 place-items-center rounded-xl md:size-11 md:rounded-2xl',
                color,
            )}
        >
            <Icon aria-hidden className="size-5" />
        </span>
    );
}

const tones = {
    DRAFT: 'bg-muted text-muted-foreground',
    IN_REVIEW: 'bg-info-soft text-info',
    PUBLISHED: 'bg-success-soft text-success',
    ARCHIVED: 'bg-muted text-muted-foreground',
    RETURNED: 'bg-warning-soft text-warning',
};

/** A draft that a reviewer sent back has a status of its own for the author. */
export function StatusBadge({
    status,
    returned = false,
}: {
    status: TestDraft['status'];
    returned?: boolean;
}) {
    const t = useTranslations('content.status');
    const shown = returned ? 'RETURNED' : status;
    return (
        <Badge className={cn('h-7 px-3 text-[0.8125rem]', tones[shown])}>
            {t(shown)}
        </Badge>
    );
}

export const isReturned = ({ status, lastReview }: ManagedTest) =>
    status === 'DRAFT' && lastReview?.action === 'REQUEST_CHANGES';

/** Names and dates of tests, in the language of the page. */
export function useTestText() {
    const t = useTranslations('content');
    const locale = useLocale();
    const part = (code: string, withSkill = true) => {
        const [, skill, kind, number] =
            code.match(/^([A-Z]+)_(PART|PASSAGE|TASK)_(\d+)$/) ?? [];
        // A JSON file may name a part no exam has.
        if (!skill) return code;
        const name = t(`part.${kind as 'PART'}`, { number });
        return withSkill ? `${t(`skill.${skill as Skill}`)} · ${name}` : name;
    };
    const date = (value: string) =>
        new Date(value)
            .toLocaleDateString(locale, {
                day: '2-digit',
                month: '2-digit',
                // Only when it helps.
                year:
                    new Date(value).getFullYear() === new Date().getFullYear()
                        ? undefined
                        : 'numeric',
            })
            // Vietnamese data of browsers writes 23-12, people write 23/12.
            .replaceAll('-', '/');
    const time = (value: string | Date) =>
        new Date(value).toLocaleTimeString(locale, {
            hour: '2-digit',
            minute: '2-digit',
        });
    /** "VSTEP · Nghe, đủ phần". A single part is named when it is known. */
    const scope = (test: {
        examCode: string;
        kind: TestDraft['kind'];
        skills: Skill[];
        partCode?: string;
    }) => {
        const skills = test.skills.map((s) => t(`skill.${s}`)).join(', ');
        const what =
            test.kind === 'FULL'
                ? t('allSkills')
                : test.partCode
                  ? part(test.partCode)
                  : t(test.kind === 'SKILL' ? 'oneSkill' : 'onePart', {
                        skill: skills || t('noSkill'),
                    });
        return `${test.examCode} · ${what}`;
    };
    /** The same for a whole test, with how long it takes. */
    const about = (test: TestDraft) =>
        [
            scope({
                ...test,
                skills: [...new Set(test.sections.map(({ skill }) => skill))],
                partCode:
                    test.kind === 'PART'
                        ? test.sections[0]?.partCode
                        : undefined,
            }),
            test.durationSeconds &&
                t('view.minutes', {
                    count: Math.round(test.durationSeconds / 60),
                }),
            t(`source.${test.sourceType}`) +
                (test.sourceRef ? `: ${test.sourceRef}` : ''),
        ]
            .filter(Boolean)
            .join(' · ');
    return { part, date, time, scope, about };
}
