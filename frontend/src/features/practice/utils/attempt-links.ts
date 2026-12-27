import type { AttemptSummary } from '../api/attempts';

type Kind = Pick<AttemptSummary, 'id' | 'mode'>;

/** Where an open attempt goes on. A mock exam has a room of its own. */
export const openHref = ({ id, mode }: Kind) =>
    mode === 'MOCK_EXAM' ? `/mock-exams/${id}` : `/attempts/${id}`;

export const resultHref = ({ id, mode }: Kind) =>
    `${openHref({ id, mode })}/result`;
