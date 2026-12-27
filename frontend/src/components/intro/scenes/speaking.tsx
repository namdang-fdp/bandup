import { useTranslations } from 'next-intl';
import Image from 'next/image';
import { cn } from '@/lib/utils';
import { after, In, Scores, Wave } from './parts';
import s from './scenes.module.css';

const question =
    'Let’s talk about your hometown. What do you like most about it?'.split(
        ' ',
    );

export function Examiner() {
    const t = useTranslations('intro.scene');
    return (
        <>
            <Image
                src="/speaking/examiner.webp"
                alt=""
                fill
                sizes="55rem"
                className={s.bg}
                style={{ objectPosition: '76% 50%' }}
            />
            <div className={s.hud}>
                <span className={cn(s.pill, s.dk)}>{t('part')}</span>
                <span className={cn(s.pill, s.dk)}>03:42</span>
            </div>
            <div className={s.sub}>
                <p lang="en">
                    {question.map((word, index) => (
                        <span
                            key={index}
                            className={s.a}
                            style={after(0.4 + index * 0.16)}
                        >
                            {word}{' '}
                        </span>
                    ))}
                </p>
                <In d={2.6} className={s.mic}>
                    <svg viewBox="0 0 24 24">
                        <path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3" />
                    </svg>
                    <Wave bars={26} className={s.tk} />
                    <span>{t('listening')}</span>
                </In>
            </div>
        </>
    );
}

export function Places() {
    const t = useTranslations('intro.scene');
    return (
        <>
            <div className={s.tri}>
                {(['exam', 'library', 'cafe'] as const).map((room, index) => (
                    <figure key={room} style={after(index * 0.18)}>
                        <Image
                            src={`/speaking/${room}/still.webp`}
                            alt=""
                            fill
                            sizes="(min-width: 48rem) 19rem, 24rem"
                        />
                        <figcaption>{t(`rooms.${room}`)}</figcaption>
                    </figure>
                ))}
            </div>
            <div className={s.vo}>
                {(['GB', 'US', 'AU', 'CA', 'IN'] as const).map(
                    (voice, index) => (
                        <In
                            key={voice}
                            d={0.8 + index * 0.12}
                            className={s.pill}
                        >
                            {t(`voices.${voice}`)}
                        </In>
                    ),
                )}
            </div>
        </>
    );
}

export function Better() {
    const t = useTranslations('intro.scene');
    return (
        <div className={s.two}>
            <div className={s.ct}>
                <In className={s.bb}>
                    <small>{t('said')}</small>
                    <span lang="en">
                        My hometown is very <span className={s.r}>peace</span>{' '}
                        and people <span className={s.r}>is</span> friendly.
                    </span>
                </In>
                <In d={0.7} className={cn(s.bb, s.me)}>
                    <small>{t('better')}</small>
                    <span lang="en">
                        My hometown is so <b>peaceful</b>, and everyone there{' '}
                        <b>is really friendly</b>.
                    </span>
                </In>
            </div>
            <Scores
                d={1.3}
                total={6}
                parts={[
                    ['grammar', 5.5],
                    ['words', 6],
                    ['sounds', 6.5],
                    ['flow', 6],
                    ['content', 6],
                ]}
            />
        </div>
    );
}
