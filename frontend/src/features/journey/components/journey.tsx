'use client';

/** The map of a world: the island with its nine places. The film of each chapter tells the story. */
import { useLocale } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { loadPlaces } from '../logic/places';
import { worldOf } from '../worlds';
import { routesOf, type World } from '../worlds/world';
import { Island } from './island';
import { Shell } from './shell';

/** `id` is one of `WORLDS`. */
export function Journey({ id }: { id: string }) {
    return (
        <Shell>
            <Map world={worldOf(id)!} />
        </Shell>
    );
}

function Map({ world }: { world: World }) {
    const locale = useLocale() === 'en' ? 'en' : 'vi';
    const router = useRouter();
    const [done] = useState(() => loadPlaces(world.id).done);
    return (
        <>
            <h1 className="sr-only">{world.title[locale]}</h1>
            <Island
                world={world}
                done={done}
                onOpen={(id) => router.push(routesOf(world)[id]!)}
            />
        </>
    );
}
