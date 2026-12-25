import type { Skill } from '@/lib/exam/exam-structure';

/** Text colours of lines and bars, which take the current colour. */
export const skillColors: Record<Skill, string> = {
    LISTENING: 'text-skill-listening',
    READING: 'text-skill-reading',
    WRITING: 'text-skill-writing',
    SPEAKING: 'text-skill-speaking',
};
