import { expect, it } from 'vitest';
import {
    cardPrompt,
    promptEnd,
    questionPrompt,
    readCards,
    readQuestions,
} from '@/features/vocabulary/utils/ai-prompt';

it('asks for the shape it reads', () => {
    expect(readCards(cardPrompt)).toEqual({ refusal: 'prompt' });
    expect(readQuestions(questionPrompt)).toEqual({ refusal: 'prompt' });
    const cards = readCards(cardPrompt.replace(promptEnd, ''));
    expect('value' in cards && cards.value[0].collocations).toBe(
        '<phrase>\n<phrase>',
    );
    // Only the words in <> stand in the way.
    expect(
        readQuestions(
            questionPrompt
                .replace(promptEnd, '')
                .replace('"<topic>"', '"TRAVEL"')
                .replace('"<kind>"', '"WRITING"'),
        ),
    ).toMatchObject({ value: [{ topic: 'TRAVEL', kind: 'WRITING' }] });
});
