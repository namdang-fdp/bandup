import type { ReviewItem, ReviewPackage } from './api/packages';

/** Where a test of a package is read. The address says which package to go on with. */
export const readingHref = (packageId: string, item: ReviewItem) =>
    `/admin/tests/${item.content!.contentId}?package=${packageId}&item=${item.id}`;

/** What this reviewer still has to open, samples first: they unlock publishing. */
export const nextToRead = ({ type, items }: ReviewPackage, current?: string) =>
    type === 'TEST'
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
