import Image from 'next/image';
import { useState } from 'react';

/** An uploaded picture on top of a drawing. A broken file or a link that ran out leaves the drawing. */
export const Picture = ({ url }: { url: string | null | undefined }) =>
    // The key gives a new link another try.
    url ? <Loaded key={url} url={url} /> : null;

function Loaded({ url }: { url: string }) {
    const [broken, setBroken] = useState(false);
    if (broken) return null;
    return (
        <Image
            unoptimized
            fill
            src={url}
            alt=""
            onError={() => setBroken(true)}
            className="object-cover"
        />
    );
}
