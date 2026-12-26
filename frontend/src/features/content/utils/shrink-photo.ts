/** AI looks at no more than this, so more would only take longer to send. */
const maxSide = 2200;

/**
 * A photo as a small, upright JPEG, without the place where it was taken. Throws when the browser
 * cannot open it.
 */
export async function shrinkPhoto(file: File): Promise<File> {
    const photo = await createImageBitmap(file);
    try {
        const scale = Math.min(
            1,
            maxSide / Math.max(photo.width, photo.height),
        );
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(photo.width * scale));
        canvas.height = Math.max(1, Math.round(photo.height * scale));
        const context = canvas.getContext('2d')!;
        // A JPEG would show transparent parts in black.
        context.fillStyle = '#fff';
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.imageSmoothingQuality = 'high';
        context.drawImage(photo, 0, 0, canvas.width, canvas.height);
        const small = await new Promise<Blob | null>((done) =>
            canvas.toBlob(done, 'image/jpeg', 0.85),
        );
        if (!small) throw new Error('This photo cannot be drawn');
        return new File([small], file.name, { type: 'image/jpeg' });
    } finally {
        photo.close();
    }
}
