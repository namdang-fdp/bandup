import { useLocalSearchParams } from 'expo-router';
import { Load } from '~/components/load';
import { Screen } from '~/components/screen';
import { useSpeakingSession } from '~/features/speaking/hooks';
import { Result } from '~/features/speaking/result';

export default function SpeakingResultPage() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const session = useSpeakingSession(id, true);
    return (
        <Screen edges={['bottom']}>
            <Load query={session}>
                {(session) => <Result session={session} />}
            </Load>
        </Screen>
    );
}
