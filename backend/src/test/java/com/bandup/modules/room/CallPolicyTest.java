package com.bandup.modules.room;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.modules.room.enumType.CallMode;
import com.bandup.modules.room.enumType.CallQuality;
import com.bandup.modules.room.enumType.CallSource;
import com.bandup.modules.room.policy.CallPolicy;

import org.junit.jupiter.api.Test;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;

class CallPolicyTest {
    private static final Duration HOUR = Duration.ofHours(1);

    private static CallMode mode(long bytes) {
        return CallPolicy.mode(bytes, 900 * CallPolicy.GB, 980 * CallPolicy.GB);
    }

    @Test
    void picturesStopFirstAndVoicesLater() {
        assertThat(mode(0)).isEqualTo(CallMode.FULL);
        assertThat(mode(900 * CallPolicy.GB - 1)).isEqualTo(CallMode.FULL);
        assertThat(mode(900 * CallPolicy.GB)).isEqualTo(CallMode.AUDIO_ONLY);
        assertThat(mode(980 * CallPolicy.GB - 1)).isEqualTo(CallMode.AUDIO_ONLY);
        assertThat(mode(980 * CallPolicy.GB)).isEqualTo(CallMode.OFF);
    }

    @Test
    void countsWhatOneViewerCostsInAnHour() {
        assertThat(CallPolicy.bytes(CallSource.CAMERA, CallQuality.HIGH, false, HOUR))
                .isEqualTo(222_750_000);
        assertThat(CallPolicy.bytes(CallSource.CAMERA, CallQuality.LOW, false, HOUR))
                .isEqualTo(59_400_000);
        assertThat(CallPolicy.bytes(CallSource.CAMERA, CallQuality.LOW, true, HOUR))
                .isEqualTo(39_600_000);
        assertThat(CallPolicy.bytes(CallSource.SCREEN, CallQuality.HIGH, true, HOUR))
                .isEqualTo(297_000_000);
        assertThat(CallPolicy.bytes(CallSource.MIC, CallQuality.HIGH, true, HOUR))
                .isEqualTo(15_840_000);
    }

    @Test
    void onlyCamerasGetSmallerWhileTheRoomStudies() {
        assertThat(CallPolicy.quality(CallSource.CAMERA, CallQuality.HIGH, true))
                .isEqualTo(CallQuality.LOW);
        assertThat(CallPolicy.quality(CallSource.CAMERA, CallQuality.HIGH, false))
                .isEqualTo(CallQuality.HIGH);
        assertThat(CallPolicy.quality(CallSource.SCREEN, CallQuality.LOW, true))
                .isEqualTo(CallQuality.HIGH);
    }

    @Test
    void theMonthIsTheOneOfTheBill() {
        // Already January in Vietnam, still December for the provider.
        assertThat(CallPolicy.month(Instant.parse("2026-12-31T23:00:00Z")))
                .isEqualTo(LocalDate.of(2026, 12, 1));
        assertThat(CallPolicy.month(Instant.parse("2027-01-01T00:00:00Z")))
                .isEqualTo(LocalDate.of(2027, 1, 1));
    }
}
