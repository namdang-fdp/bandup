import type { ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslations } from 'use-intl';
import { colors, radius, shadow, space } from '~/theme';
import { Text } from './text';

/** Comes up from the bottom to ask or say one thing. Without `onClose` it has to be answered. */
export function Sheet({
    open,
    title,
    onClose,
    children,
}: {
    open: boolean;
    title: string;
    onClose?: () => void;
    children: ReactNode;
}) {
    const t = useTranslations('practice.attempt');
    const { top, bottom } = useSafeAreaInsets();
    return (
        <Modal
            visible={open}
            transparent
            animationType="fade"
            statusBarTranslucent
            navigationBarTranslucent
            onRequestClose={() => onClose?.()}
        >
            <View style={[styles.page, { paddingTop: top + space(6) }]}>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t('close')}
                    accessible={!!onClose}
                    onPress={onClose}
                    style={StyleSheet.absoluteFill}
                />
                <View style={styles.sheet} accessibilityViewIsModal>
                    <ScrollView
                        contentContainerStyle={[
                            styles.content,
                            { paddingBottom: bottom + space(5) },
                        ]}
                    >
                        <Text variant="h2">{title}</Text>
                        {children}
                    </ScrollView>
                </View>
            </View>
        </Modal>
    );
}

const styles = StyleSheet.create({
    page: {
        flex: 1,
        justifyContent: 'flex-end',
        backgroundColor: 'rgba(53, 29, 45, 0.45)',
    },
    sheet: {
        flexShrink: 1,
        borderTopLeftRadius: radius.lg,
        borderTopRightRadius: radius.lg,
        backgroundColor: colors.background,
        overflow: 'hidden',
        ...shadow.raised,
    },
    content: { gap: space(4), padding: space(5) },
});
