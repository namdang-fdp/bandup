import { useTranslations } from 'next-intl';
import { faces } from '../engine/gestures';
import type { Saying } from '../live/sayings';
import { plate } from './plate';

/** What somebody just said or showed. The chat reads the words out, so they are only for the eye. */
export function Bubble({ said: { message, gesture } }: { said: Saying }) {
    const t = useTranslations('town.gestures');
    return (
        <>
            {gesture && (
                <span
                    role="img"
                    aria-label={t(gesture.kind)}
                    className="text-4xl leading-none motion-safe:animate-bounce"
                >
                    {faces[gesture.kind]}
                </span>
            )}
            {message && (
                <span
                    aria-hidden
                    className={`${plate} line-clamp-4 w-max max-w-60 bg-white px-2.5 pt-1.5 pb-1 text-center text-[15px] leading-snug font-medium break-words`}
                >
                    {message.text}
                </span>
            )}
        </>
    );
}
