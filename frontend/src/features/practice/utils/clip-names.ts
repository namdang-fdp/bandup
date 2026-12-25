import type { Clip } from '../api/library';

/** What a clip is called and, for one of a test, where it comes from. A part without a name goes by its test. */
export const clipNames = (
    { source, title, testTitle, partCode }: Clip,
    part: (code: string, withSkill?: boolean) => string,
) => ({
    title: title ?? testTitle,
    from:
        source === 'LESSON'
            ? undefined
            : [source, title ? testTitle : partCode && part(partCode, false)]
                  .filter(Boolean)
                  .join(' · '),
});
