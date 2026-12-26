import type { ComponentProps } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const looks = {
    glass: 'bg-foreground/45 text-white backdrop-blur-sm hover:bg-foreground/70 hover:text-white aria-expanded:bg-white aria-expanded:[text-shadow:none] aria-expanded:text-foreground',
    bare: 'text-white/85 hover:bg-foreground/45 hover:text-white data-[state=open]:bg-foreground/45',
    solid: '[text-shadow:none] bg-white text-foreground hover:bg-white/90 hover:text-foreground',
};

/** A button that lies on a scene instead of on paper. */
export const SceneButton = ({
    look = 'glass',
    className,
    ...props
}: Omit<ComponentProps<typeof Button>, 'variant'> & {
    look?: keyof typeof looks;
}) => (
    <Button
        variant="ghost"
        className={cn(
            'focus-visible:border-white focus-visible:ring-white/70',
            looks[look],
            className,
        )}
        {...props}
    />
);
