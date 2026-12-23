'use client';

import {
    GooeyToaster as GooeyToasterPrimitive,
    gooeyToast as show,
    type GooeyToasterProps,
} from 'goey-toast';
import Image from 'next/image';
import { Bu } from '@/components/bu';
import 'goey-toast/styles.css';

/** The library's variables on our tokens, so toasts follow the theme. */
const colors = `
.gooey-wrapper {
    --gooey-fill: var(--popover);
    --gooey-border: var(--border);
    --gooey-title-text: var(--popover-foreground);
    --gooey-title-default: var(--primary);
    --gooey-title-loading: var(--muted-foreground);
    --gooey-title-success: var(--success);
    --gooey-title-error: var(--destructive);
    --gooey-title-info: var(--info);
    --gooey-description: var(--muted-foreground);
    --gooey-progress-success: var(--primary);
    font-family: var(--font-nunito), sans-serif;
}`;

function GooeyToaster(props: GooeyToasterProps) {
    return (
        <>
            <style>{colors}</style>
            <GooeyToasterPrimitive
                position="top-right"
                sound={false}
                showTimestamp={false}
                {...props}
            />
        </>
    );
}

/** Bu pops up over the edge of the toast, so the picture is larger than its slot. */
const picture =
    'toast-peek absolute bottom-[-7px] left-1/2 size-12 -translate-x-1/2';
const classNames = { icon: 'relative w-10!', title: 'font-extrabold!' };

/** Every toast has a second line: the drop only opens when there is something in it. */
const gooeyToast = {
    success: (title: string, description: string) =>
        show.success(title, {
            description,
            classNames,
            icon: <Bu className={picture} />,
        }),
    error: (title: string, description: string) =>
        show.error(title, {
            description,
            classNames,
            icon: (
                <Image
                    src="/bu-sad.svg"
                    width={48}
                    height={48}
                    alt=""
                    className={picture}
                />
            ),
        }),
};

export { GooeyToaster, gooeyToast };
