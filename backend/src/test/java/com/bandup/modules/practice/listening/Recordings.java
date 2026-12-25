package com.bandup.modules.practice.listening;

import java.nio.ByteBuffer;
import java.nio.ByteOrder;

/** Silent recordings in the one format that is accepted. */
public final class Recordings {
    private Recordings() {}

    public static byte[] wav(int seconds) {
        int data = seconds * 32_000;
        return ByteBuffer.allocate(44 + data)
                .order(ByteOrder.LITTLE_ENDIAN)
                .put("RIFF".getBytes())
                .putInt(36 + data)
                .put("WAVEfmt ".getBytes())
                .putInt(16)
                .putShort((short) 1)
                .putShort((short) 1)
                .putInt(16_000)
                .putInt(32_000)
                .putShort((short) 2)
                .putShort((short) 16)
                .put("data".getBytes())
                .putInt(data)
                .array();
    }
}
