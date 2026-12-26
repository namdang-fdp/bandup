/** The learner's own pictures. They stay in this browser and are never sent anywhere. */
export type OwnPicture = { id: string; url: string };

type Stored = { id: string; userId: string; addedAt: number; blob: Blob };

const table = 'pictures';
/** As wide as most screens are sharp. Smaller files open faster. */
const longest = 2560;
const urls = new Map<string, string>();

const done = <T>(request: IDBRequest<T>) =>
    new Promise<T>((resolve, reject) => {
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });

async function store(mode: IDBTransactionMode) {
    const request = indexedDB.open('bandup-study-room', 1);
    request.onupgradeneeded = () =>
        request.result.createObjectStore(table, { keyPath: 'id' });
    const database = await done(request);
    const transaction = database.transaction(table, mode);
    transaction.oncomplete = () => database.close();
    transaction.onabort = () => database.close();
    return transaction.objectStore(table);
}

function show({ id, blob }: Stored): OwnPicture {
    const url = urls.get(id) ?? URL.createObjectURL(blob);
    urls.set(id, url);
    return { id, url };
}

/** Whoever else learns in this browser has their own. */
export async function listPictures(userId: string) {
    const all: Stored[] = await done((await store('readonly')).getAll());
    return all
        .filter((one) => one.userId === userId)
        .sort((a, b) => a.addedAt - b.addedAt)
        .map(show);
}

export async function addPicture(userId: string, file: File) {
    const stored: Stored = {
        id: crypto.randomUUID(),
        userId,
        addedAt: Date.now(),
        blob: await shrink(file),
    };
    await done((await store('readwrite')).put(stored));
    return show(stored);
}

export async function removePicture(id: string) {
    await done((await store('readwrite')).delete(id));
    const url = urls.get(id);
    if (url) URL.revokeObjectURL(url);
    urls.delete(id);
}

/** Draws it again, which also drops where and when it was taken. Fails for anything but a picture. */
async function shrink(file: File) {
    const picture = await createImageBitmap(file);
    const scale = Math.min(
        1,
        longest / Math.max(picture.width, picture.height),
    );
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(picture.width * scale);
    canvas.height = Math.round(picture.height * scale);
    canvas
        .getContext('2d')!
        .drawImage(picture, 0, 0, canvas.width, canvas.height);
    picture.close();
    return new Promise<Blob>((resolve, reject) =>
        canvas.toBlob(
            (blob) => (blob ? resolve(blob) : reject(new Error('empty'))),
            'image/jpeg',
            0.88,
        ),
    );
}
