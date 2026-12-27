import { useReducedMotion } from 'motion/react';
import { useTranslations } from 'next-intl';
import Image from 'next/image';
import { cn } from '@/lib/utils';
import { after, colors, Face, In } from './parts';
import s from './scenes.module.css';

const arc = 'M10 125A190 115 0 0 1 390 125';

export function Together() {
    const t = useTranslations('intro.scene');
    const still = useReducedMotion();
    const people = [
        ['An', colors.sun],
        ['Bình', colors.mint],
        ['Chi', colors.lilac],
        [t('you'), colors.pink],
    ];
    return (
        <>
            <Image
                src="/scenes/ha-long.webp"
                alt=""
                fill
                sizes="55rem"
                className={s.bg}
            />
            <div className={s.cl4}>
                {people.map(([name, color], index) => (
                    <div
                        key={name}
                        className={s.a}
                        style={{
                            ...after(0.3 + index * 0.2),
                            background: color,
                        }}
                    >
                        <Face color={color} />
                        <span>{name}</span>
                    </div>
                ))}
            </div>
            <div className={s.sky}>
                <svg viewBox="0 0 400 130">
                    <path d={arc} />
                    {still ? (
                        <circle r="13" cx="105" cy="26" />
                    ) : (
                        <circle r="13">
                            <animateMotion
                                dur="14s"
                                repeatCount="indefinite"
                                path={arc}
                            />
                        </circle>
                    )}
                </svg>
                <div className={s.clk}>
                    24<em>:</em>59
                </div>
                <p>{t('focus')}</p>
            </div>
        </>
    );
}

const places = ['ha-long', 'da-lat', 'trang-an', 'sai-gon', 'phu-yen'] as const;

export function Views() {
    const t = useTranslations('intro.scene');
    const noise = useTranslations('room.space.noises');
    return (
        <>
            <div className={cn(s.tri, s.five)}>
                {places.map((place, index) => (
                    <figure key={place} style={after(index * 0.12)}>
                        <Image
                            src={`/scenes/${place}.webp`}
                            alt=""
                            fill
                            sizes="(min-width: 48rem) 19rem, 14rem"
                        />
                        <figcaption>{t(`places.${place}`)}</figcaption>
                    </figure>
                ))}
            </div>
            <div className={s.vo}>
                {(['rain', 'cafe', 'white'] as const).map((name, index) => (
                    <In key={name} d={0.8 + index * 0.15} className={s.pill}>
                        {noise(name)}
                    </In>
                ))}
            </div>
        </>
    );
}

export function Plans() {
    const t = useTranslations('intro.scene');
    const ranking = [
        ['Chi', colors.lilac, 245],
        [t('you'), colors.pink, 210],
        ['An', colors.sun, 150],
        ['Bình', colors.mint, 95],
    ] as const;
    return (
        <div className={cn(s.two, s.mid)}>
            <div className={s.rk}>
                {ranking.map(([name, color, minutes], index) => (
                    <In key={name} d={index * 0.2}>
                        <Face color={color} />
                        <span>{name}</span>
                        <i>
                            <u
                                style={{
                                    ...after(0.3 + index * 0.2),
                                    width: `${(minutes / 245) * 100}%`,
                                }}
                            />
                        </i>
                        <b>{t('minutes', { count: minutes })}</b>
                    </In>
                ))}
            </div>
            <In d={1.2} className={cn(s.c, s.pl)}>
                <small>{t('plan')}</small>
                <b>{t('planName')}</b>
                <span>{t('planTime')}</span>
                <em>{t('planMail')}</em>
            </In>
        </div>
    );
}
