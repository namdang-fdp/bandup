import { Text as Native, type TextProps } from 'react-native';
import { colors, type, type Color } from '~/theme';

export type Variant = keyof typeof type;

/** All words of the app. They grow with the font size of the phone. */
export function Text({
    variant = 'body',
    color = 'foreground',
    center,
    style,
    ...props
}: TextProps & { variant?: Variant; color?: Color; center?: boolean }) {
    return (
        <Native
            accessibilityRole={
                variant === 'h1' || variant === 'h2' || variant === 'h3'
                    ? 'header'
                    : undefined
            }
            {...props}
            style={[
                type[variant],
                { color: colors[color] },
                center && { textAlign: 'center' },
                style,
            ]}
        />
    );
}
