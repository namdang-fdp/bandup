/** Measures how loud a microphone is. Nothing is recorded or sent. */
export class VoiceMeter {
    private readonly context: AudioContext;
    private readonly analyser: AnalyserNode;
    private readonly samples: Float32Array<ArrayBuffer>;

    constructor(media: MediaStreamTrack) {
        this.context = new AudioContext();
        this.analyser = this.context.createAnalyser();
        this.analyser.fftSize = 512;
        this.samples = new Float32Array(this.analyser.fftSize);
        this.context
            .createMediaStreamSource(new MediaStream([media]))
            .connect(this.analyser);
    }

    /** From 0 to 1. */
    level() {
        this.analyser.getFloatTimeDomainData(this.samples);
        const sum = this.samples.reduce((all, one) => all + one * one, 0);
        return Math.sqrt(sum / this.samples.length);
    }

    close() {
        void this.context.close();
    }
}
