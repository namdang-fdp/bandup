'use client';

import { useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import { Button } from './button';
import { EyeIcon, type EyeIconHandle } from './eye';
import { EyeOffIcon } from './eye-off';
import { Input } from './input';

export function PasswordInput({
    showLabel,
    hideLabel,
    className,
    ...props
}: Omit<React.ComponentProps<typeof Input>, 'type'> & {
    showLabel: string;
    hideLabel: string;
}) {
    const [visible, setVisible] = useState(false);
    const icon = useRef<EyeIconHandle>(null);
    // The icon shows the current state: an open eye while the password can be read.
    const Icon = visible ? EyeIcon : EyeOffIcon;
    return (
        <div className="relative">
            <Input
                {...props}
                type={visible ? 'text' : 'password'}
                // Lets Bu look away. See bu.css.
                data-secret={visible ? 'shown' : 'hidden'}
                className={cn('pr-13', className)}
            />
            <Button
                type="button"
                variant="ghost"
                size="icon"
                className="text-muted-foreground absolute top-0.5 right-0.5"
                aria-label={visible ? hideLabel : showLabel}
                onClick={() => setVisible(!visible)}
                onMouseEnter={() => icon.current?.startAnimation()}
                onMouseLeave={() => icon.current?.stopAnimation()}
            >
                <Icon ref={icon} size={20} />
            </Button>
        </div>
    );
}
