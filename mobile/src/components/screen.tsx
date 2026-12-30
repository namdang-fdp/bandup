import type { ReactElement, ReactNode } from 'react';
import {
    KeyboardAvoidingView,
    ScrollView,
    StyleSheet,
    View,
    type RefreshControlProps,
    type StyleProp,
    type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useKeyboardOffset } from '~/lib/use-keyboard-offset';
import { colors, space } from '~/theme';

/** A page that scrolls, clear of the system bars and of the keyboard. */
export function Screen({
    children,
    /** Below a header or above the tabs somebody else keeps that edge clear. */
    edges = ['top', 'bottom'],
    refresh,
    style,
}: {
    children: ReactNode;
    edges?: ('top' | 'bottom')[];
    refresh?: ReactElement<RefreshControlProps>;
    style?: StyleProp<ViewStyle>;
}) {
    const insets = useSafeAreaInsets();
    const { offset, page } = useKeyboardOffset();
    return (
        <View {...page} style={styles.page}>
            <KeyboardAvoidingView
                behavior="padding"
                keyboardVerticalOffset={offset}
                style={styles.page}
            >
                <ScrollView
                    keyboardShouldPersistTaps="handled"
                    refreshControl={refresh}
                    contentContainerStyle={[
                        styles.content,
                        {
                            paddingTop:
                                space(5) +
                                (edges.includes('top') ? insets.top : 0),
                            paddingBottom:
                                space(8) +
                                (edges.includes('bottom') ? insets.bottom : 0),
                        },
                        style,
                    ]}
                >
                    {children}
                </ScrollView>
            </KeyboardAvoidingView>
        </View>
    );
}

const styles = StyleSheet.create({
    page: { flex: 1, backgroundColor: colors.background },
    content: { flexGrow: 1, paddingHorizontal: space(5), gap: space(5) },
});
