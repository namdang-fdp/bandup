import { findAnswer } from '@/lib/ai-answer';
import { importSchema } from '../schemas/test';
import { promptEnd } from './ai-prompt';

/** Finds the test in what an AI answered. */
export const readAnswer = (text: string) =>
    findAnswer(text, { schema: importSchema, promptEnd, key: 'sections' });
