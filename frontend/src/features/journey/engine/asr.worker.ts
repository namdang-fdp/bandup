/**
 * Speech recognition with TinyASR (Apache 2.0) in a worker. The sound is turned into
 * words here, on the device: nothing is sent anywhere and nothing is kept.
 * The files come from scripts/journey-asr.sh.
 */
type Asr = {
    memory: WebAssembly.Memory;
    tinyasr_alloc: (n: number) => number;
    tinyasr_dealloc: (p: number, n: number) => void;
    tinyasr_load: (
        a: number,
        an: number,
        v: number,
        vn: number,
        err: number,
        errn: number,
    ) => number;
    tinyasr_file_new: (
        m: number,
        lang: number,
        beam: number,
        err: number,
        errn: number,
    ) => number;
    tinyasr_file_push: (f: number, pcm: number, n: number) => void;
    tinyasr_file_finish: (f: number) => void;
    tinyasr_file_next: (f: number) => number;
    tinyasr_file_free: (f: number) => void;
};

type In = { type: 'load'; base: string } | { type: 'hear'; pcm: Float32Array };
export type Out =
    | { type: 'progress'; percent: number }
    | { type: 'ready' }
    | { type: 'heard'; text: string }
    | { type: 'failed' };

const post = (message: Out) => self.postMessage(message);
let asr: Asr;
let model = 0;

const bytes = () => new Uint8Array(asr.memory.buffer);
function put(data: Uint8Array): [number, number] {
    const at = asr.tinyasr_alloc(data.length);
    bytes().set(data, at);
    return [at, data.length];
}
function text(at: number) {
    const all = bytes();
    let end = at;
    while (all[end]) end++;
    return new TextDecoder().decode(all.slice(at, end));
}

async function unzip(data: Uint8Array<ArrayBuffer>) {
    // A server may have unpacked it already.
    if (data[0] !== 0x1f || data[1] !== 0x8b) return data;
    const stream = new Blob([data])
        .stream()
        .pipeThrough(new DecompressionStream('gzip'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function get(url: string, read: (bytes: number) => void) {
    const response = await fetch(url);
    if (!response.ok || !response.body) throw new Error(url);
    const chunks: Uint8Array[] = [];
    const reader = response.body.getReader();
    for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        read(value.length);
    }
    return new Uint8Array(
        await new Blob(chunks as Uint8Array<ArrayBuffer>[]).arrayBuffer(),
    );
}

/** Bytes of the three files, for the progress bar. */
const TOTAL = 34_800_000;

async function load(base: string) {
    let got = 0;
    let last = -1;
    const read = (n: number) => {
        got += n;
        const percent = Math.min(99, Math.round((got / TOTAL) * 100));
        if (percent !== last)
            post({ type: 'progress', percent: (last = percent) });
    };
    const [wasm, vad, weights] = await Promise.all([
        get(`${base}/tinyasr.wasm`, read),
        get(`${base}/silero_vad.onnx.gz`, read).then(unzip),
        get(`${base}/en-ru-uk.tzf.gz`, read).then(unzip),
    ]);
    const { instance } = await WebAssembly.instantiate(wasm, {
        env: { now: () => performance.now() / 1000 },
    });
    asr = instance.exports as unknown as Asr;
    const a = put(weights);
    const v = put(vad);
    const err = asr.tinyasr_alloc(256);
    model = asr.tinyasr_load(a[0], a[1], v[0], v[1], err, 256);
    asr.tinyasr_dealloc(...a);
    asr.tinyasr_dealloc(...v);
    asr.tinyasr_dealloc(err, 256);
    if (!model) throw new Error('model');
}

function hear(pcm: Float32Array) {
    const lang = put(new TextEncoder().encode('en\0'));
    const err = asr.tinyasr_alloc(256);
    const file = asr.tinyasr_file_new(model, lang[0], 4, err, 256);
    asr.tinyasr_dealloc(...lang);
    asr.tinyasr_dealloc(err, 256);
    if (!file) throw new Error('session');
    const at = asr.tinyasr_alloc(pcm.length * 4);
    new Float32Array(asr.memory.buffer, at, pcm.length).set(pcm);
    const words: string[] = [];
    const drain = () => {
        for (let r; (r = asr.tinyasr_file_next(file));)
            for (const w of JSON.parse(text(r)) as { text: string }[])
                words.push(w.text);
    };
    asr.tinyasr_file_push(file, at, pcm.length);
    drain();
    asr.tinyasr_file_finish(file);
    drain();
    asr.tinyasr_file_free(file);
    asr.tinyasr_dealloc(at, pcm.length * 4);
    return words.join(' ');
}

self.onmessage = async ({ data }: MessageEvent<In>) => {
    try {
        if (data.type === 'load') {
            await load(data.base);
            post({ type: 'ready' });
        } else post({ type: 'heard', text: hear(data.pcm) });
    } catch {
        post({ type: 'failed' });
    }
};
