import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useMemo } from 'react';
import { Note } from '@/components/note';
import { Button } from '@/components/ui/button';
import type { AttemptResult, Paper } from '../api/attempts';
import { useSavedMarks } from '../hooks/use-marks';
import { findingsOf, mainFinding } from '../utils/findings';

const ways = {
    found: '/decks?goal=BOOKS&group=PARAPHRASE',
    missed: '/practice?skill=READING',
};

/** What to practise next, once the highlights say the same about several wrong questions. */
export function ReadingHint({
    result,
    paper,
}: {
    result: AttemptResult;
    paper: Paper;
}) {
    const t = useTranslations('practice.reader.hint');
    const marks = useSavedMarks(
        result.attemptId,
        paper.sections.some(({ skill }) => skill === 'READING'),
    ).data;
    const finding = useMemo(
        () => marks && mainFinding(findingsOf(result, paper, marks).values()),
        [marks, paper, result],
    );
    if (!finding) return null;
    return (
        <Note title={t(`${finding}.title`)}>
            <Button variant="link" className="h-auto px-0" asChild>
                <Link href={ways[finding]}>{t(`${finding}.link`)}</Link>
            </Button>
        </Note>
    );
}
