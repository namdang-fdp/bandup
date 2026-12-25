import type { Skill } from '@/lib/exam/exam-structure';

/** Text colours of lines and bars, which take the current colour. */
export const skillColors: Record<Skill, string> = {
    LISTENING: 'text-skill-listening',
    READING: 'text-skill-reading',
    WRITING: 'text-skill-writing',
    SPEAKING: 'text-skill-speaking',
};

/** The same colours for charts, which take a value and not a class. */
export const skillStrokes: Record<Skill, string> = {
    LISTENING: 'var(--skill-listening)',
    READING: 'var(--skill-reading)',
    WRITING: 'var(--skill-writing)',
    SPEAKING: 'var(--skill-speaking)',
};
