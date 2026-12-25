import axios from 'axios';
import { ApiError } from './errors';

type Form = { url: string; fields: Record<string, string> };

/** Posts one file straight to storage, with the form the backend signed for it. */
export async function sendToStorage(
    { url, fields }: Form,
    file: Blob,
    options: {
        signal?: AbortSignal;
        onProgress?: (percent: number) => void;
    } = {},
) {
    const { signal, onProgress } = options;
    const body = new FormData();
    for (const [name, value] of Object.entries(fields))
        body.append(name, value);
    // Storage ignores every field after the file.
    body.append('file', file);
    // Not apiClient: storage is another site and must not get our headers.
    await axios
        .post(url, body, {
            signal,
            onUploadProgress: ({ loaded, total }) =>
                onProgress?.(total ? (loaded / total) * 100 : 0),
        })
        .catch((error) => {
            if (signal?.aborted) throw error;
            throw axios.isAxiosError(error) && error.response
                ? new ApiError(error.response.status, 'STORAGE_UNAVAILABLE')
                : new ApiError(null, 'NETWORK_ERROR');
        });
}
