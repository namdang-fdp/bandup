import { CircleCheck, CircleMinus, CircleX } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/utils';
import type { System } from '../api/admin';
import { useFormats } from '../utils/format';

const looks = {
    UP: { icon: CircleCheck, color: 'text-success' },
    DOWN: { icon: CircleX, color: 'text-destructive' },
    OFF: { icon: CircleMinus, color: 'text-muted-foreground' },
};
export const serviceNames = ['AUTH', 'STORAGE', 'AI', 'AVATAR'] as const;

/** Whether each service answered the last time it was asked, and how fast. */
export function Services({ services }: { services: System['services'] }) {
    const t = useTranslations('admin.service');
    const { ms: time } = useFormats();
    const down = services.filter(({ state }) => state === 'DOWN').length;
    return (
        <>
            <p
                className={cn(
                    'font-heading text-2xl leading-tight font-extrabold',
                    down && 'text-destructive',
                )}
            >
                {services.length ? t('sum', { down }) : t('notYet')}
            </p>
            <ul className="grid gap-2.5">
                {services.map(({ name, state, ms }) => {
                    const { icon: Icon, color } =
                        looks[state as keyof typeof looks] ?? looks.OFF;
                    const known = serviceNames.find((one) => one === name);
                    return (
                        <li key={name} className="flex items-center gap-3">
                            <Icon
                                aria-hidden
                                className={cn('size-5 shrink-0', color)}
                            />
                            <span className="min-w-0 flex-1 font-semibold">
                                {known ? t(`name.${known}`) : name}
                            </span>
                            <span className="text-muted-foreground tabular-nums">
                                {state === 'UP'
                                    ? time(ms)
                                    : t(state === 'DOWN' ? 'DOWN' : 'OFF')}
                            </span>
                        </li>
                    );
                })}
            </ul>
        </>
    );
}
