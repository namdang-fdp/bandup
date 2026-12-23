import { expect, it } from 'vitest';
import { formatScore, rawScore } from '@/features/practice/utils/marks';
import { score } from './fixtures';

it('writes a scaled score the way the exam does', () => {
    expect(formatScore(score({ scaledScore: 7, scale: 'VSTEP_10' }))).toBe(
        '7.0/10',
    );
    expect(
        formatScore(score({ scaledScore: 6.5, scale: 'IELTS_BAND_9' })),
    ).toBe('6.5');
    expect(formatScore(score())).toBeNull();
});

it('writes half a mark, but no needless zeros', () => {
    expect(rawScore(score({ rawScore: 7.5, maxScore: 10 }))).toBe('7.5/10');
    expect(rawScore(score({ rawScore: 7, maxScore: 10 }))).toBe('7/10');
});
