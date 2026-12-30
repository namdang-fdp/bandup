import { useLocalSearchParams } from 'expo-router';
import { Load } from '~/components/load';
import { useClip } from '~/features/listening/hooks';
import { Practice, type PracticeMode } from '~/features/listening/practice';

export default function ClipPage() {
    const { id, mode } = useLocalSearchParams<{
        id: string;
        mode: PracticeMode;
    }>();
    const clip = useClip(id);
    return (
        <Load query={clip}>
            {(detail) => (
                <Practice
                    clipId={id}
                    mode={mode === 'shadowing' ? mode : 'dictation'}
                    detail={detail}
                    renew={() => clip.refetch({ throwOnError: true })}
                />
            )}
        </Load>
    );
}
