import type { StartAiImport } from '../api/ai-imports';
import { shrinkPhoto } from './shrink-photo';

type Role = NonNullable<StartAiImport['files']>[number]['role'];

export type SourceFile = {
    id: string;
    file: File;
    type: string;
    role: Role;
    /** Pages of a PDF to read. Null for the first or the last one. */
    fromPage: number | null;
    toPage: number | null;
};

const types: Record<string, string> = {
    pdf: 'application/pdf',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    webp: 'image/webp',
};
const isPhoto = (type: string) => type.startsWith('image/');
export const accept = Object.keys(types)
    .map((extension) => `.${extension}`)
    .join();
export const isPdf = (type: string) => type === types.pdf;

const maxFiles = 30;
const maxSize = 20 * 2 ** 20;
/** What fits on 30 pages. The server counts the same way. */
export const maxText = 120_000;

/**
 * Adds files, or says why it cannot. A file with "answer" in its name most likely holds them.
 * Photos of pages come in the order of their names, whatever order they were chosen in.
 */
export async function addFiles(
    known: SourceFile[],
    added: File[],
): Promise<SourceFile[] | 'type' | 'size' | 'count'> {
    if (known.length + added.length > maxFiles) return 'count';
    const next = [...known];
    for (let file of [...added].sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { numeric: true }),
    )) {
        let type = types[file.name.split('.').pop()!.toLowerCase()];
        if (!type || !file.size) return 'type';
        if (isPhoto(type)) {
            // One after another: phones have little memory for open photos.
            try {
                file = await shrinkPhoto(file);
            } catch {
                return 'type';
            }
            type = file.type;
        }
        next.push({
            id: crypto.randomUUID(),
            file,
            type,
            role: /answer|key|đáp án|dap[ _-]?an/i.test(
                file.name.normalize('NFC'),
            )
                ? 'ANSWERS'
                : 'TEST',
            fromPage: null,
            toPage: null,
        });
    }
    if (next.reduce((sum, { file }) => sum + file.size, 0) > maxSize)
        return 'size';
    // A single file is the test, whatever it is called.
    if (next.length && next.every(({ role }) => role === 'ANSWERS'))
        next[0] = { ...next[0], role: 'TEST' };
    return next;
}

/** "De_thi so 3.pdf" → "De thi so 3" */
export const titleOf = (name: string) =>
    name
        .replace(/\.[^.]+$/, '')
        .replace(/_+/g, ' ')
        .trim()
        .slice(0, 200);

export const goodRange = ({ fromPage, toPage }: SourceFile) =>
    (fromPage ?? 1) >= 1 && (toPage === null || toPage >= (fromPage ?? 1));
