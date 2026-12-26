const maxBytes = 2 ** 21;
/** Wide enough for the column on a sharp screen. */
const maxSide = 1600;
/** What share cards of other sites show without cutting. */
const cover = { width: 1600, height: 838 };

/**
 * A photo as an upright JPEG of at most 2 MB, the only kind Spring takes. Drawing it again also
 * drops what the camera wrote into the file. Fails when the browser cannot read it as a picture.
 */
export async function toJpeg(file: Blob, kind: 'text' | 'cover') {
    const photo = await createImageBitmap(file);
    try {
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d')!;
        let scale: number;
        if (kind === 'cover') {
            Object.assign(canvas, cover);
            scale = Math.max(
                cover.width / photo.width,
                cover.height / photo.height,
            );
        } else {
            scale = Math.min(1, maxSide / Math.max(photo.width, photo.height));
            canvas.width = Math.max(1, Math.round(photo.width * scale));
            canvas.height = Math.max(1, Math.round(photo.height * scale));
        }
        // A JPEG would show transparent parts in black.
        context.fillStyle = '#fff';
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.imageSmoothingQuality = 'high';
        const [width, height] = [photo.width * scale, photo.height * scale];
        context.drawImage(
            photo,
            (canvas.width - width) / 2,
            (canvas.height - height) / 2,
            width,
            height,
        );
        for (const quality of [0.85, 0.7, 0.5]) {
            const blob = await new Promise<Blob | null>((done) =>
                canvas.toBlob(done, 'image/jpeg', quality),
            );
            if (blob && blob.size <= maxBytes) return blob;
        }
        throw new Error('This picture stays too large');
    } finally {
        photo.close();
    }
}
