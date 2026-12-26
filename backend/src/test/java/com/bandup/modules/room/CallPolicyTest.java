package com.bandup.modules.room;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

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

    private static CallPolicy caps(long video, long audio) {
        var any = Duration.ofMinutes(1);
        return new CallPolicy(true, 12, 6, any, 180, video, audio, any, any, any, any);
    }

    @Test
    void picturesStopFirstAndVoicesLater() {
        var policy = caps(900, 980);
        assertThat(policy.mode(0)).isEqualTo(CallMode.FULL);
        assertThat(policy.mode(900 * CallPolicy.GB - 1)).isEqualTo(CallMode.FULL);
        assertThat(policy.mode(900 * CallPolicy.GB)).isEqualTo(CallMode.AUDIO_ONLY);
        assertThat(policy.mode(980 * CallPolicy.GB - 1)).isEqualTo(CallMode.AUDIO_ONLY);
        assertThat(policy.mode(980 * CallPolicy.GB)).isEqualTo(CallMode.OFF);
    }

    @Test
    void refusesCapsInTheWrongOrder() {
        assertThatThrownBy(() -> caps(990, 980)).isInstanceOf(IllegalArgumentException.class);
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
