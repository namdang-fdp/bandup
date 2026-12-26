import { Bell, CloudRain, Coffee, Waves } from 'lucide-react';
import { useTranslations } from 'next-intl';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { noises } from '../live/ambience';
import {
    scenes,
    useRoomPreferences,
    type Scene,
} from '../stores/room-preferences';
import { SceneView } from './scenes';

const icons = { rain: CloudRain, cafe: Coffee, white: Waves };

/** Sounds and a picture to study by. Everybody has their own. */
export function SpaceCard() {
    const t = useTranslations('room.space');
    const { scene, volumes, chime, set } = useRoomPreferences();
    return (
        <Card className="enter">
            <CardHeader>
                <CardTitle>
                    <h2 className="text-xl">{t('title')}</h2>
                </CardTitle>
                <CardDescription>{t('text')}</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-5">
                <ToggleGroup
                    type="single"
                    value={scene}
                    aria-label={t('scene')}
                    className="grid w-full grid-cols-5 gap-2"
                    onValueChange={(next) =>
                        next && set({ scene: next as Scene })
                    }
                >
                    {scenes.map((name) => (
                        <ToggleGroupItem
                            key={name}
                            value={name}
                            aria-label={t(`scenes.${name}`)}
                            title={t(`scenes.${name}`)}
                            className="data-[state=on]:border-primary relative h-12 overflow-hidden rounded-2xl border-2 p-0 first:rounded-l-2xl last:rounded-r-2xl"
                        >
                            <SceneView name={name} />
                        </ToggleGroupItem>
                    ))}
                </ToggleGroup>
                {noises.map((noise) => {
                    const Icon = icons[noise];
                    return (
                        <div
                            key={noise}
                            className="grid grid-cols-[auto_minmax(0,7rem)_minmax(0,1fr)] items-center gap-3"
                        >
                            <Icon
                                aria-hidden
                                className="text-brand-text size-5"
                            />
                            <span className="text-sm font-bold">
                                {t(`noises.${noise}`)}
                            </span>
                            <Slider
                                thumbLabel={t('volume', {
                                    name: t(`noises.${noise}`),
                                })}
                                min={0}
                                max={100}
                                step={5}
                                value={[Math.round(volumes[noise] * 100)]}
                                onValueChange={([volume]) =>
                                    set({
                                        volumes: {
                                            ...volumes,
                                            [noise]: volume / 100,
                                        },
                                    })
                                }
                            />
                        </div>
                    );
                })}
                <label className="flex cursor-pointer items-center gap-3 text-sm font-bold">
                    <Bell aria-hidden className="text-brand-text size-5" />
                    <span className="flex-1">{t('chime')}</span>
                    <Switch
                        checked={chime}
                        onCheckedChange={(chime) => set({ chime })}
                    />
                </label>
            </CardContent>
        </Card>
    );
}
