package com.bandup.modules.room.policy;

import com.bandup.modules.room.enumType.CallMode;
import com.bandup.modules.room.enumType.CallQuality;
import com.bandup.modules.room.enumType.CallSource;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;

/**
 * What a call may cost. The numbers are those of
 * docs/superpowers/specs/2026-12-26-band-28-study-room-design.md.
 *
 * @param people how many may be in one call
 * @param cameras how many of them may show a picture
 * @param silence after how long without a sign a seat is empty
 * @param videoMinutes per person and day
 * @param videoCapGb per month for everybody together; from here on calls carry no pictures
 * @param audioCapGb from here on there are no calls
 * @param sweep how often empty seats are looked for
 * @param meter how often the bytes are counted
 * @param measure how often the provider is asked what it counted
 * @param kept how long the rows of a call stay
 */
@ConfigurationProperties("bandup.room.call")
public record CallPolicy(
        boolean enabled,
        int people,
        int cameras,
        Duration silence,
        int videoMinutes,
        long videoCapGb,
        long audioCapGb,
        Duration sweep,
        Duration meter,
        Duration measure,
        Duration kept) {
    public static final long GB = 1_000_000_000;

    /** Packet headers on top of the picture and the voice. */
    private static final double OVERHEAD = 1.1;

    public CallPolicy {
        if (videoCapGb > audioCapGb)
            throw new IllegalArgumentException("The cap for pictures is above the one for calls");
    }

    /** Both caps look at all bytes, because the provider's free part does too. */
    public CallMode mode(long bytes) {
        if (bytes >= audioCapGb * GB) return CallMode.OFF;
        return bytes >= videoCapGb * GB ? CallMode.AUDIO_ONLY : CallMode.FULL;
    }

    /** The browsers send no more than this, so it is what one viewer costs at most. */
    public static long bytes(
            CallSource source, CallQuality quality, boolean focusing, Duration time) {
        int kbps =
                switch (source) {
                    case MIC -> 32;
                    case SCREEN -> 600;
                    case CAMERA -> focusing ? 80 : quality == CallQuality.HIGH ? 450 : 120;
                };
        return Math.round(kbps * 125 * OVERHEAD * time.toSeconds());
    }

    /** While they study the picture is a small one, whatever they ask for. */
    public static CallQuality quality(CallSource source, CallQuality wanted, boolean focusing) {
        if (source != CallSource.CAMERA) return CallQuality.HIGH;
        return focusing ? CallQuality.LOW : wanted;
    }

    /** The provider bills by UTC months. */
    public static LocalDate month(Instant now) {
        return now.atZone(ZoneOffset.UTC).toLocalDate().withDayOfMonth(1);
    }
}
