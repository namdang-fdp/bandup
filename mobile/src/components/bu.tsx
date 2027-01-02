import { Image, type ImageStyle } from 'expo-image';
import type { StyleProp } from 'react-native';

const faces = {
    hello: require('../../assets/bu-hello.png'),
    happy: require('../../assets/bu-happy.png'),
    celebrate: require('../../assets/bu-celebrate.png'),
    proud: require('../../assets/bu-proud.png'),
    thinking: require('../../assets/bu-thinking.png'),
    wow: require('../../assets/bu-wow.png'),
    sad: require('../../assets/bu-sad.png'),
    sleepy: require('../../assets/bu-sleepy.png'),
};
export type Face = keyof typeof faces;

/** The mascot, always next to a sentence and once per screen. See design/system/mascot.md. */
export function Bu({
    face = 'hello',
    size = 120,
    style,
}: {
    face?: Face;
    size?: number;
    style?: StyleProp<ImageStyle>;
}) {
    return (
        <Image
            source={faces[face]}
            accessible={false}
            importantForAccessibility="no"
            style={[{ width: size, height: size }, style]}
        />
    );
}
