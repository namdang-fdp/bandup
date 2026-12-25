const side = 512;

/**
 * The middle of a picture as a small square JPEG. Drawing it again also drops what the camera wrote
 * into the file, such as the place. Fails when the browser cannot read the file as a picture.
 */
export async function toSquare(file: Blob): Promise<Blob> {
    const picture = await createImageBitmap(file);
    const { width, height } = picture;
    const cut = Math.min(width, height);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = side;
    const context = canvas.getContext('2d')!;
    // JPEG has no transparency and would turn it black.
    context.fillStyle = '#fff';
    context.fillRect(0, 0, side, side);
    context.imageSmoothingQuality = 'high';
    context.drawImage(
        picture,
        (width - cut) / 2,
        (height - cut) / 2,
        cut,
        cut,
        0,
        0,
        side,
        side,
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
