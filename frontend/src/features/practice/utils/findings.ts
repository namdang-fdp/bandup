import { readPassage, type Span } from '@/lib/exam/passage-text';
import type {
    AttemptResult,
    Paper,
    ResultQuestion,
    SectionMarks,
} from '../api/attempts';
import { marksOf } from './marks';
import { touches } from './reader';

/** Whether the learner had highlighted the sentence with the answer. */
export type Finding = 'found' | 'missed';

/** Who highlights this much of a passage tells nothing with it. */
const widest = 0.25;
/** So many questions have to say the same before it is worth a word. */
const enough = 3;

/**
 * Why a question went wrong, as far as the highlights tell. Null for questions that are right or
 * blank, without a known place in the passage, or without a highlight that says something.
 */
export function findingOf(
    wrong: boolean,
    evidence: Span[],
    highlights: Span[],
    passageLength: number,
): Finding | null {
    const telling = highlights.filter(
        ({ start, end }) => end - start <= passageLength * widest,
    );
    if (!wrong || !evidence.length || !telling.length) return null;
    return telling.some((highlight) =>
        evidence.some((place) => touches(highlight, place)),
    )
        ? 'found'
        : 'missed';
}

/** By question id. Worked out when it is read, so the rules can change. */
export function findingsOf(
    result: AttemptResult,
    paper: Paper,
    marks: SectionMarks[],
) {
    const outcomes = marksOf(result);
    const all = new Map<string, Finding>();
    for (const section of result.sections) {
        const { highlights = [] } =
            marks.find((one) => one.sectionId === section.sectionId) ?? {};
        const passage = paper.sections.find(
            (one) => one.id === section.sectionId,
        )?.passage;
        if (!highlights.length || !passage) continue;
        const { length } = readPassage(passage).text;
        const questions: ResultQuestion[] = section.groups.flatMap(
            (group) => group.questions,
        );
        for (const { questionId, evidence } of questions) {
            const finding = findingOf(
                outcomes.get(questionId) === 'wrong',
                evidence,
                highlights,
                length,
            );
            if (finding) all.set(questionId, finding);
        }
    }
    return all;
}

/** What most of the wrong questions have in common, once there are enough of them. */
export function mainFinding(findings: Iterable<Finding>): Finding | null {
    const list = [...findings];
    const found = list.filter((finding) => finding === 'found').length;
    const missed = list.length - found;
    if (Math.max(found, missed) < enough) return null;
    return found > missed ? 'found' : 'missed';
}
