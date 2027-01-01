import type { SpeakingParts } from '../api/speaking';
import { topicOf } from './topic';

/** One speaking part of a test, as something to talk about. */
export type SpeakingTopic = {
    testId: string;
    sectionId: string;
    part: number;
    title: string;
    topic: SpeakingParts['parts'][number]['topic'];
    seconds: number | null;
};

export const topicsOf = (
    tests: SpeakingParts[],
    examCode: 'IELTS' | 'VSTEP',
): SpeakingTopic[] =>
    tests.flatMap((test) =>
        test.parts
            // The previous backend ignores `speaking` and sends the other parts.
            .filter(({ skill }) => skill === 'SPEAKING')
            .map((part) => ({
                testId: test.testId,
                sectionId: part.sectionId,
                part: Number(part.partCode.split('_').at(-1)),
                // A part of VSTEP is only called after its kind, such as "Social Interaction".
                title:
                    (examCode === 'IELTS' && part.title) || topicOf(test.title),
                topic: part.topic,
                seconds: part.durationSeconds,
            })),
    );
