import type { ReviewItem, ReviewPackage } from './api/packages';

/** The pages where reviewers read what an item became. */
const pages: Record<string, string> = {
    TEST: 'tests',
    DECK: 'decks',
    IDEA_QUESTION: 'ideas',
    LESSON: 'lessons',
    POST: 'blog',
};

/**
 * Where an item of a package is read, if it can be. The address says which package to go on with.
 * What went back to its sender is theirs alone.
 */
export const readingHref = (
    { id, type }: Pick<ReviewPackage, 'id' | 'type'>,
    { id: itemId, content }: ReviewItem,
) =>
    pages[type] && content && content.state !== 'DRAFT'
        ? `/admin/${pages[type]}/${content.contentId}?package=${id}&item=${itemId}`
        : undefined;

/**
 * Where a reviewer reads the new version of what is published. It is decided on its own, not with
 * the package, so the address names none.
 */
export const newVersionHref = (
    type: string,
    content: NonNullable<ReviewItem['content']>,
) =>
    pages[type] && content.newVersion?.state === 'IN_REVIEW'
        ? `/admin/${pages[type]}/${content.newVersion.contentId}`
        : undefined;

/** What this reviewer still has to open, samples first: they unlock publishing. */
export const nextToRead = ({ type, items }: ReviewPackage, current?: string) =>
    pages[type]
        ? items
              .filter(
                  ({ id, revision, read, sample, group }) =>
                      id !== current &&
                      revision &&
                      !read &&
                      (sample || group === 'NEEDS_REVIEW'),
              )
              .toSorted((a, b) => Number(b.sample) - Number(a.sample))[0]
        : undefined;
