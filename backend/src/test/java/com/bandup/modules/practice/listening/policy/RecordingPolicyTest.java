package com.bandup.modules.practice.listening.policy;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.modules.practice.listening.Recordings;

import org.junit.jupiter.api.Test;

import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.util.Arrays;

class RecordingPolicyTest {
    private static byte[] changed(int offset, int value) {
        byte[] wav = Recordings.wav(1);
        ByteBuffer.wrap(wav).order(ByteOrder.LITTLE_ENDIAN).putShort(offset, (short) value);
        return wav;
    }

    /** Puts a chunk of odd length, which has a padding byte, before the sound. */
    private static byte[] withNote() {
        byte[] wav = Recordings.wav(1);
        var bytes = ByteBuffer.allocate(wav.length + 12).order(ByteOrder.LITTLE_ENDIAN);
        bytes.put(wav, 0, 36).put("LIST".getBytes()).putInt(3).put(new byte[4]);
        return bytes.put(wav, 36, wav.length - 36).array();
    }

    @Test
    void takesWhatAzureUnderstands() {
        assertThat(RecordingPolicy.accepts(Recordings.wav(1))).isTrue();
        assertThat(RecordingPolicy.accepts(Recordings.wav(20))).isTrue();
        assertThat(RecordingPolicy.accepts(withNote())).isTrue();
    }

    @Test
    void refusesEverythingElse() {
        byte[] good = Recordings.wav(1);
        assertThat(RecordingPolicy.accepts(new byte[0])).isFalse();
        assertThat(RecordingPolicy.accepts("not a recording".getBytes())).isFalse();
        assertThat(RecordingPolicy.accepts(Recordings.wav(0))).isFalse();
        assertThat(RecordingPolicy.accepts(Recordings.wav(21))).isFalse();
        for (int length : new int[] {4, 12, 20, 36, 44, good.length - 2})
            assertThat(RecordingPolicy.accepts(Arrays.copyOf(good, length)))
                    .as("%s", length)
                    .isFalse();
        // Format, channels, sample rate, bytes a second, bytes a sample, bits.
        for (int offset : new int[] {20, 22, 24, 28, 32, 34})
            assertThat(RecordingPolicy.accepts(changed(offset, 3))).as("%s", offset).isFalse();
        var endless = good.clone();
        ByteBuffer.wrap(endless).order(ByteOrder.LITTLE_ENDIAN).putInt(40, -1);
        assertThat(RecordingPolicy.accepts(endless)).isFalse();
    }
}
