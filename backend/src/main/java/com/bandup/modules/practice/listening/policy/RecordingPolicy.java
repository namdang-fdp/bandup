package com.bandup.modules.practice.listening.policy;

import java.nio.ByteBuffer;
import java.nio.ByteOrder;

/**
 * Accepts PCM WAV with 16 kHz, 16 bits, one channel and at most 20 seconds of sound. Azure can hang
 * on a header that is wrong.
 */
public final class RecordingPolicy {
    /** What ai-service takes: 860,000 characters of base64. */
    public static final int MAX_BYTES = 645_000;

    private static final int BYTES_PER_SECOND = 32_000;
    private static final int MAX_SOUND = 20 * BYTES_PER_SECOND;
    private static final int RIFF = 0x46464952;
    private static final int WAVE = 0x45564157;
    private static final int FORMAT = 0x20746d66;
    private static final int DATA = 0x61746164;

    private RecordingPolicy() {}

    public static boolean accepts(byte[] recording) {
        if (recording.length > MAX_BYTES || recording.length < 12) return false;
        var bytes = ByteBuffer.wrap(recording).order(ByteOrder.LITTLE_ENDIAN);
        if (bytes.getInt() != RIFF) return false;
        bytes.getInt();
        if (bytes.getInt() != WAVE) return false;
        boolean known = false;
        while (bytes.remaining() >= 8) {
            int chunk = bytes.getInt();
            int size = bytes.getInt();
            if (size < 0 || size > bytes.remaining()) return false;
            if (chunk == DATA) return known && size > 0 && size <= MAX_SOUND && size % 2 == 0;
            int next = bytes.position() + size + size % 2;
            if (chunk == FORMAT) {
                if (size < 16 || !supported(bytes)) return false;
                known = true;
            }
            if (next > bytes.limit()) return false;
            bytes.position(next);
        }
        return false;
    }

    private static boolean supported(ByteBuffer format) {
        return format.getShort() == 1
                && format.getShort() == 1
                && format.getInt() == BYTES_PER_SECOND / 2
                && format.getInt() == BYTES_PER_SECOND
                && format.getShort() == 2
                && format.getShort() == 16;
    }
}
