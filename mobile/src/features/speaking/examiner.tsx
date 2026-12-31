import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';
import { User } from '~/components/icons';
import { colors, radius } from '~/theme';

/** The picture of the examiner. A room without a face has only a sign for one. */
export const Portrait = ({
    url,
    size,
}: {
    url: string | null | undefined;
    size: number;
}) => (
    <View
        style={[styles.frame, { width: size, height: size }]}
        importantForAccessibility="no-hide-descendants"
    >
        {url ? (
            <Image source={url} style={styles.picture} contentFit="cover" />
        ) : (
            <User size={size / 2} color={colors.skillSpeaking} />
        )}
    </View>
);

const styles = StyleSheet.create({
    frame: {
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
        borderRadius: radius.full,
        backgroundColor: colors.skillSpeakingSoft,
    },
    picture: { width: '100%', height: '100%' },
});
