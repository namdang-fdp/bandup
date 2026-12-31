import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { button, plate } from '@/features/town/components/plate';
import { clue, questions } from '../data/mission';
import { sentence, type Mission } from '../logic/mission';

export function Result({
    mission,
    onAgain,
}: {
    mission: Mission;
    onAgain: () => void;
}) {
    const t = useTranslations('journey.street');
    const again = questions.filter(({ id }) => mission.missed[id]);
    const minutes = Math.floor(mission.time / 60);
    const seconds = String(Math.floor(mission.time % 60)).padStart(2, '0');
    return (
        <section
            aria-label={t('done.title')}
            className={`${plate} animate-enter absolute top-1/2 right-[6%] z-20 grid max-h-[86%] w-96 -translate-y-1/2 gap-4 overflow-auto bg-[#fff4e6] p-6 leading-snug text-[#351d2d]`}
        >
            <h2 className="text-2xl">{t('done.title')}</h2>
            <p className="rounded-md bg-[#fbd452] p-3">
                {clue.text.en}
                <span lang="vi" className="block text-sm font-medium">
                    {clue.text.vi}
                </span>
            </p>
            <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-2">
                <dt className="font-medium">{t('done.time')}</dt>
                <dd>
                    {minutes}:{seconds}
                </dd>
                <dt className="font-medium">{t('done.items')}</dt>
                <dd>
                    {mission.solved.length + Number(mission.slip)}/
                    {questions.length + 1}
                </dd>
                <dt className="font-medium">{t('done.lost')}</dt>
                <dd>{mission.lost}</dd>
            </dl>
            <div>
                <h3 className="mb-1.5 font-medium">{t('done.again')}</h3>
                {again.length ? (
                    <ul className="grid gap-1.5">
                        {again.map((question) => (
                            <li key={question.id}>
                                {sentence(question, question.answer)}
                            </li>
                        ))}
                    </ul>
                ) : (
                    <p>{t('done.none')}</p>
                )}
            </div>
            <div className="flex flex-wrap gap-3">
                <button
                    type="button"
                    autoFocus
                    onClick={onAgain}
                    className={`${button} bg-[#ba4374] text-white`}
                >
                    {t('restart')}
                </button>
                <Link
                    href="/journey/detective-town"
                    className={`${button} bg-white`}
                >
                    {t('back')}
                </Link>
            </div>
        </section>
    );
}
