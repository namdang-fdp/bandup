const sizes = { avatar: [512, 512], cover: [1536, 512] } as const;
export type PictureKind = keyof typeof sizes;

/**
 * The middle of a picture as a small JPEG in the shape it is shown in. Drawing it again also drops
 * what the camera wrote into the file, such as the place. Fails when the browser cannot read the
 * file as a picture.
 */
export async function toPicture(file: Blob, kind: PictureKind): Promise<Blob> {
    const picture = await createImageBitmap(file);
    const [width, height] = sizes[kind];
    const scale = Math.min(picture.width / width, picture.height / height);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d')!;
    // JPEG has no transparency and would turn it black.
    context.fillStyle = '#fff';
    context.fillRect(0, 0, width, height);
    context.imageSmoothingQuality = 'high';
    context.drawImage(
        picture,
        (picture.width - width * scale) / 2,
        (picture.height - height * scale) / 2,
        width * scale,
        height * scale,
        0,
        0,
        width,
        height,
    );
    picture.close();
    return new Promise((resolve, reject) =>
        canvas.toBlob(
            (blob) => (blob ? resolve(blob) : reject(new Error('No JPEG'))),
            'image/jpeg',
            0.9,
        ),
    );
}
