import { LoaderCircle, UserRound } from 'lucide-react';
import { Bu } from '@/components/bu';
import { cn } from '@/lib/utils';
import type { ExaminerInfo } from '../api/speaking';

const grounds = [
    'from-skill-speaking-soft to-brand-soft',
    'from-info-soft to-skill-speaking-soft',
    'from-warning-soft to-brand-soft',
    'from-success-soft to-info-soft',
];

/** Somebody to talk to: a picture of the face, or Bu. Fills its parent. */
export function Portrait({
    examiner,
    className,
}: {
    examiner: Pick<ExaminerInfo, 'id' | 'portraitUrl' | 'status'> | null;
    className?: string;
}) {
    // The same colour every time, and not the same for all.
    const ground = examiner
        ? grounds[parseInt(examiner.id.slice(-2), 16) % grounds.length]
        : 'from-brand-soft to-warning-soft';
    return (
        <span
            className={cn(
                'absolute inset-0 grid place-items-center overflow-hidden bg-linear-to-br',
                ground,
                className,
            )}
        >
            {!examiner ? (
                <Bu className="h-[58%] w-auto" />
            ) : examiner.portraitUrl ? (
                // A signed link of one hour: nothing for the image optimiser to keep.
                // eslint-disable-next-line @next/next/no-img-element
                <img
                    src={examiner.portraitUrl}
                    alt=""
                    className="absolute inset-0 size-full object-cover object-bottom"
                />
            ) : examiner.status === 'CONVERTING' ? (
                <LoaderCircle
                    aria-hidden
                    className="text-skill-speaking size-10 animate-spin motion-reduce:animate-none"
                />
            ) : (
                <UserRound
                    aria-hidden
                    strokeWidth={1.25}
                    className="text-skill-speaking/50 size-1/2"
                />
            )}
        </span>
    );
}
