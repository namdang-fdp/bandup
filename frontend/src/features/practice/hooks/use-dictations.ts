import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useExamText } from '@/components/exam/exam-labels';
import { listClips, type DictationClip } from '../api/dictations';

export const useClips = (testId: string) =>
    useQuery({
        queryKey: ['practice', 'clips', testId],
        queryFn: () => listClips(testId),
    });

/** "Phần 1, đoạn 2": clips are counted within their part. */
export function useClipName() {
    const t = useTranslations('practice.dictation');
    const { part } = useExamText();
    return (clip: DictationClip, clips: DictationClip[]) =>
        t('clip', {
            part: part(clip.partCode, false),
            number:
                clips
                    .filter(({ partCode }) => partCode === clip.partCode)
                    .indexOf(clip) + 1,
        });
}
