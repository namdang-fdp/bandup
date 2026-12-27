import { useTranslations } from 'next-intl';
import { useFormats } from '../utils/format';

/** How far new people came. Each bar is a share of everybody who joined. */
export function FunnelSteps({
    joined,
    learned,
    paid,
}: {
    joined: number;
    learned: number;
    paid: number;
}) {
    const t = useTranslations('admin.funnel');
    const { percent } = useFormats();
    return (
        <ol className="grid gap-4">
            {(
                [
                    ['joined', joined, 'bg-chart-1'],
                    ['learned', learned, 'bg-chart-1/75'],
                    ['paid', paid, 'bg-chart-1/50'],
                ] as const
            ).map(([step, count, color]) => (
                <li key={step} className="grid gap-1.5">
                    <p className="flex items-baseline justify-between gap-3">
                        <span className="font-semibold">{t(step)}</span>
                        <span className="whitespace-nowrap">
                            <strong className="font-heading text-2xl leading-none">
                                {count}
                            </strong>{' '}
                            <span className="text-muted-foreground tabular-nums">
                                {step !== 'joined' && percent(count, joined)}
                            </span>
                        </span>
                    </p>
                    <span
                        aria-hidden
                        className={`${color} h-3 min-w-1 rounded-r-sm`}
                        style={{ width: `${(count / joined) * 100}%` }}
                    />
                </li>
            ))}
        </ol>
    );
}
