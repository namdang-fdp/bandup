package com.bandup.infrastructure.storage;

import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.Optional;

/**
 * Copies a JPEG without what cameras and programs wrote into it: the place, the time, the device, a
 * preview, comments, and whatever follows the picture. The pixels stay as they are. Only the parts
 * a browser needs are copied, so an unknown part cannot slip through.
 */
public final class JpegCleaner {
    public record Picture(byte[] bytes, int width, int height) {}

    private static final int SOI = 0xD8;
    private static final int EOI = 0xD9;
    private static final int SOS = 0xDA;
    private static final byte[] ICC = "ICC_PROFILE\0".getBytes(StandardCharsets.ISO_8859_1);
    private static final byte[] ADOBE = "Adobe".getBytes(StandardCharsets.ISO_8859_1);
    private static final int MAX_SIDE = 6_000;

    private final byte[] file;
    private final ByteArrayOutputStream clean;
    private int at = 2;
    private int width;
    private int height;

    private JpegCleaner(byte[] file) {
        this.file = file;
        clean = new ByteArrayOutputStream(file.length);
    }

    /** Empty when the file is no complete JPEG, or larger than 6,000 pixels on one side. */
    public static Optional<Picture> clean(byte[] file) {
        if (file.length < 4 || (file[0] & 0xFF) != 0xFF || (file[1] & 0xFF) != SOI)
            return Optional.empty();
        var cleaner = new JpegCleaner(file);
        try {
            return cleaner.copy()
                    ? Optional.of(
                            new Picture(cleaner.clean.toByteArray(), cleaner.width, cleaner.height))
                    : Optional.empty();
        } catch (IndexOutOfBoundsException e) {
            return Optional.empty();
        }
    }

    private boolean copy() {
        clean.write(file, 0, 2);
        boolean scanned = false;
        while (true) {
            if (unsigned(at) != 0xFF) return false;
            // Any number of filling bytes may stand before a marker.
            while (unsigned(at + 1) == 0xFF) at++;
            int marker = unsigned(at + 1);
            if (marker == EOI) {
                clean.write(0xFF);
                clean.write(EOI);
                return scanned && width > 0 && height > 0;
            }
            int length = unsigned(at + 2) << 8 | unsigned(at + 3);
            int end = at + 2 + length;
            if (length < 2 || end > file.length) return false;
            if (isFrame(marker) && !readSize()) return false;
            if (isNeeded(marker, end)) clean.write(file, at, end - at);
            at = end;
            if (marker == SOS) {
                if (width == 0) return false;
                copyPixels();
                scanned = true;
            }
        }
    }

    /** Pixel data runs until a marker that is neither an escaped 0xFF nor a restart. */
    private void copyPixels() {
        int start = at;
        while (true) {
            if (unsigned(at) == 0xFF) {
                int next = unsigned(at + 1);
                if (next != 0 && next != 0xFF && (next < 0xD0 || next > 0xD7)) break;
            }
            at++;
        }
        clean.write(file, start, at - start);
    }

    private boolean readSize() {
        height = unsigned(at + 5) << 8 | unsigned(at + 6);
        width = unsigned(at + 7) << 8 | unsigned(at + 8);
        return width > 0 && height > 0 && width <= MAX_SIDE && height <= MAX_SIDE;
    }

    private boolean isNeeded(int marker, int end) {
        return switch (marker) {
            case 0xC4, 0xCC, 0xDB, 0xDD, SOS -> true; // Tables, restart interval, scan
            case 0xE2 -> startsWith(ICC, end); // Colour profile; other programs use APP2 as well
            case 0xEE -> startsWith(ADOBE, end); // Says how the colours are stored
            default -> isFrame(marker);
        };
    }

    private static boolean isFrame(int marker) {
        return marker >= 0xC0
                && marker <= 0xCF
                && marker != 0xC4
                && marker != 0xC8
                && marker != 0xCC;
    }

    private boolean startsWith(byte[] name, int end) {
        int from = at + 4;
        return from + name.length <= end
                && Arrays.equals(file, from, from + name.length, name, 0, name.length);
    }

    private int unsigned(int index) {
        return file[index] & 0xFF;
    }
}
