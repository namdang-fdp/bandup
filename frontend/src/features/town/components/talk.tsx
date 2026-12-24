import { useTranslations } from 'next-intl';
import { PARTS } from '../engine/story';
import type { Talk as Shown } from '../engine/visit';

const plate =
    'border-2 border-[#351d2d] bg-[#fff4e6] rounded-[9px_7px_10px_6px/7px_10px_6px_9px]';

type TalkProps = {
    talk: Shown;
    onChoose: (index: number) => void;
};

/** What Tom says, and what the number keys choose from: an answer, or what goes into the glass. */
export function Talk({ talk, onChoose }: TalkProps) {
    const t = useTranslations('town');
    const { line, yours, replies, brewing } = talk;
    const choices = brewing
        ? PARTS[brewing].map((option) => t(`brewing.${option}`))
        : replies;
    return (
        <section
            aria-label={t('talk.title')}
            className="flex w-full flex-col gap-2 leading-snug"
        >
            {/* Always there, so screen readers notice what appears in it. */}
            <div aria-live="polite" className="contents">
                {line && (
                    <div className={`${plate} px-4 pt-3 pb-2.5 text-lg`}>
                        {yours && (
                            <p className="mb-1.5 text-[15px] opacity-75">
                                {t('talk.you')}: <span lang="en">{yours}</span>
                            </p>
                        )}
                        <p className="font-medium">
                            <b>Tom:</b> <span lang="en">{line}</span>
                        </p>
                    </div>
                )}
            </div>
            {choices && (
                <div
                    role="group"
                    aria-label={
                        brewing
                            ? `${t('brewing.title')}: ${t(`brewing.${brewing}`)}`
                            : t('talk.replies')
                    }
                    className={`flex flex-col gap-1.5 ${brewing ? 'w-64 self-center' : ''}`}
                >
                    {brewing && (
                        <p className={`${plate} self-start px-3 pt-2 pb-1.5`}>
                            <b>{t(`brewing.${brewing}`)}</b>
                        </p>
                    )}
                    {choices.map((choice, i) => (
                        <button
                            key={choice}
                            type="button"
                            aria-keyshortcuts={`${i + 1}`}
                            className={`${plate} pointer-events-auto flex cursor-pointer gap-3 px-3.5 pt-2.5 pb-2 text-left text-[17px] outline-offset-3 outline-[#ba4374] hover:bg-[#fbd452] focus-visible:outline-3`}
                            onClick={() => onChoose(i)}
                        >
                            <b aria-hidden>{i + 1}</b>
                            <span lang={brewing ? undefined : 'en'}>
                                {choice}
                            </span>
                        </button>
                    ))}
                </div>
            )}
        </section>
    );
}
