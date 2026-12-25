// Hands over what the microphone hears, twenty times a second. Used by use-recorder.ts.
class Recorder extends AudioWorkletProcessor {
    piece = new Float32Array(Math.round(sampleRate / 20));
    length = 0;

    process([[input]]) {
        for (const sample of input ?? []) {
            this.piece[this.length++] = sample;
            if (this.length < this.piece.length) continue;
            this.port.postMessage(this.piece);
            this.length = 0;
        }
        return true;
    }
}
registerProcessor('recorder', Recorder);
