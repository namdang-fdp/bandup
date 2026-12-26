import {
    Bell,
    CloudRain,
    Coffee,
    ImagePlus,
    Moon,
    Music,
    Plus,
    Trash2,
    Waves,
    X,
} from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useRef, useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { mostPictures, useOwnPictures } from '../hooks/use-own-pictures';
import { noises } from '../live/ambience';
import { collection } from '../scene-collection';
import {
    drawings,
    useRoomPreferences,
    type Scene,
} from '../stores/room-preferences';
import { toMusic } from '../utils/music';
import { SceneView } from './scenes';

const icons = { rain: CloudRain, cafe: Coffee, white: Waves };
const mostMusic = 20;

/** A picture and sounds to study by. Everybody has their own. */
export function SpacePanel() {
    const t = useTranslations('room.space');
    const { volumes, chime, set } = useRoomPreferences();
    return (
        <div className="grid gap-7">
            <Pictures />
            <Part title={t('sounds')}>
                {noises.map((noise) => (
                    <Level
                        key={noise}
                        icon={icons[noise]}
                        name={t(`noises.${noise}`)}
                        label={t('volume', { name: t(`noises.${noise}`) })}
                        value={volumes[noise]}
                        onChange={(volume) =>
                            set({ volumes: { ...volumes, [noise]: volume } })
                        }
                    />
                ))}
                <label className="flex cursor-pointer items-center gap-3 text-sm font-bold">
                    <Bell aria-hidden className="text-brand-text size-5" />
                    <span className="flex-1">{t('chime')}</span>
                    <Switch
                        checked={chime}
                        onCheckedChange={(chime) => set({ chime })}
                    />
                </label>
            </Part>
            <MusicLinks />
        </div>
    );
}

const Part = ({ title, children }: { title: string; children: ReactNode }) => (
    <section className="grid gap-4">
        <h3 className="text-lg font-extrabold">{title}</h3>
        {children}
    </section>
);

function Level({
    icon: Icon,
    name,
    label,
    value,
    onChange,
}: {
    icon: typeof Bell;
    name: string;
    label: string;
    /** From 0 to 1. */
    value: number;
    onChange: (value: number) => void;
}) {
    return (
        <div className="grid grid-cols-[auto_minmax(0,7rem)_minmax(0,1fr)] items-center gap-3">
            <Icon aria-hidden className="text-brand-text size-5" />
            <span className="text-sm font-bold">{name}</span>
            <Slider
                thumbLabel={label}
                min={0}
                max={100}
                step={5}
                value={[Math.round(value * 100)]}
                onValueChange={([next]) => onChange(next / 100)}
            />
        </div>
    );
}

function Pictures() {
    const t = useTranslations('room.space');
    const locale = useLocale();
    const { scene, dim, set } = useRoomPreferences();
    const { own = [], add, remove } = useOwnPictures();
    const file = useRef<HTMLInputElement>(null);
    const choices: { value: Scene; name: string; id?: string }[] = [
        ...own.map(({ id }, i) => ({
            value: `own:${id}` as const,
            name: t('own', { number: i + 1 }),
            id,
        })),
        ...collection.map(({ file, name }) => ({
            value: `photo:${file}` as const,
            name: name[locale === 'en' ? 'en' : 'vi'],
        })),
        ...drawings.map((name) => ({
            value: name,
            name: t(`scenes.${name}`),
        })),
    ];
    return (
        <Part title={t('scene')}>
            <ToggleGroup
                type="single"
                value={scene}
                aria-label={t('scene')}
                className="grid w-full grid-cols-2 gap-3"
                onValueChange={(next) => next && set({ scene: next as Scene })}
            >
                {choices.map(({ value, name, id }) => (
                    <div key={value} className="relative">
                        <ToggleGroupItem
                            value={value}
                            className="data-[state=on]:ring-primary ring-offset-card relative isolate flex aspect-video h-auto w-full items-end justify-start overflow-hidden rounded-2xl p-0 ring-offset-2 first:rounded-l-2xl last:rounded-r-2xl data-[state=on]:ring-3"
                        >
                            <SceneView scene={value} small />
                            <span className="bg-foreground/70 relative m-1.5 max-w-[calc(100%-0.75rem)] truncate rounded-full px-2.5 py-0.5 text-xs font-bold text-white">
                                {name}
                            </span>
                        </ToggleGroupItem>
                        {id && (
                            <Button
                                size="icon"
                                variant="secondary"
                                className="absolute top-1.5 right-1.5 size-8"
                                aria-label={t('removeOwn', { name })}
                                title={t('removeOwn', { name })}
                                onClick={() => remove.mutate(id)}
                            >
                                <Trash2 aria-hidden />
                            </Button>
                        )}
                    </div>
                ))}
            </ToggleGroup>
            {!drawings.some((name) => name === scene) && (
                <Level
                    icon={Moon}
                    name={t('dim')}
                    label={t('dim')}
                    value={dim}
                    onChange={(dim) => set({ dim: Math.min(dim, 0.85) })}
                />
            )}
            {own.length < mostPictures && (
                <div className="grid gap-2">
                    <input
                        ref={file}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        aria-label={t('addOwn')}
                        onChange={({ target }) => {
                            const picture = target.files?.[0];
                            if (picture) add.mutate(picture);
                            // The same file may be chosen again after it was removed.
                            target.value = '';
                        }}
                    />
                    <Button
                        variant="outline"
                        disabled={add.isPending}
                        onClick={() => file.current?.click()}
                    >
                        <ImagePlus aria-hidden />
                        {t('addOwn')}
                    </Button>
                    <p className="text-muted-foreground text-sm">
                        {t('ownHint')}
                    </p>
                </div>
            )}
        </Part>
    );
}

function MusicLinks() {
    const t = useTranslations('room.space');
    const { music, set } = useRoomPreferences();
    const [typed, type] = useState('');
    const [wrong, setWrong] = useState(false);
    return (
        <Part title={t('music')}>
            {music.length > 0 && (
                <ul className="grid gap-1">
                    {music.map((link) => {
                        const { site, rest } = toMusic(link)!;
                        return (
                            <li
                                key={link}
                                className="hover:bg-accent flex items-center gap-1 rounded-2xl pl-2"
                            >
                                <a
                                    href={link}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="focus-visible:ring-ring/50 flex min-w-0 flex-1 items-center gap-3 rounded-2xl py-2 outline-none focus-visible:ring-[3px]"
                                >
                                    <Music
                                        aria-hidden
                                        className="text-brand-text size-5 shrink-0"
                                    />
                                    <span className="min-w-0 truncate text-sm">
                                        <b>{site}</b> {rest}
                                    </span>
                                </a>
                                <Button
                                    size="icon"
                                    variant="ghost"
                                    className="text-muted-foreground size-9"
                                    aria-label={t('removeMusic', { link })}
                                    title={t('removeMusic', { link })}
                                    onClick={() =>
                                        set({
                                            music: music.filter(
                                                (one) => one !== link,
                                            ),
                                        })
                                    }
                                >
                                    <X aria-hidden />
                                </Button>
                            </li>
                        );
                    })}
                </ul>
            )}
            {music.length < mostMusic && (
                <form
                    className="grid gap-2"
                    onSubmit={(event) => {
                        event.preventDefault();
                        const found = toMusic(typed);
                        setWrong(!found);
                        if (!found) return;
                        set({ music: [...new Set([...music, found.link])] });
                        type('');
                    }}
                >
                    <div className="flex gap-2">
                        <Input
                            value={typed}
                            inputMode="url"
                            autoComplete="off"
                            aria-label={t('addMusic')}
                            aria-invalid={wrong}
                            aria-describedby="music-hint"
                            placeholder={t('addMusic')}
                            onChange={({ target }) => {
                                type(target.value);
                                setWrong(false);
                            }}
                        />
                        <Button
                            type="submit"
                            size="icon"
                            aria-label={t('saveMusic')}
                            disabled={!typed.trim()}
                        >
                            <Plus aria-hidden className="size-5" />
                        </Button>
                    </div>
                    <p
                        id="music-hint"
                        role={wrong ? 'alert' : undefined}
                        className={
                            wrong
                                ? 'text-destructive text-sm font-semibold'
                                : 'text-muted-foreground text-sm'
                        }
                    >
                        {t(wrong ? 'wrongMusic' : 'musicHint')}
                    </p>
                </form>
            )}
        </Part>
    );
}
