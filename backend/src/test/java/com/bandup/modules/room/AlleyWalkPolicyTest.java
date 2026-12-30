package com.bandup.modules.room;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.modules.room.dto.request.WalkRequest;
import com.bandup.modules.room.enumType.AlleyPlace;
import com.bandup.modules.room.policy.AlleyWalkPolicy;
import com.bandup.modules.room.policy.AlleyWalkPolicy.Spot;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

class AlleyWalkPolicyTest {
    private static final Instant NOW = Instant.parse("2026-12-29T10:00:00Z");

    private static WalkRequest at(double x, double z) {
        return new WalkRequest(AlleyPlace.ALLEY, x, z, 0, 0, 0, false);
    }

    /** Goes straight up the alley, one step every {@code millis}; null once a step is refused. */
    private static Spot run(double metres, int millis, int steps) {
        Spot spot = AlleyWalkPolicy.step(null, at(0, 0), NOW);
        for (int i = 1; i <= steps && spot != null; i++)
            spot =
                    AlleyWalkPolicy.step(
                            spot, at(0, -metres * i), NOW.plusMillis((long) millis * i));
        return spot;
    }

    @Test
    void runningIsBelievedAndFlyingIsNot() {
        assertThat(run(3.6 / 5, 200, 70)).isNotNull();
        assertThat(run(2 * 3.6 / 5, 200, 30)).isNull();
        assertThat(AlleyWalkPolicy.step(run(0, 200, 1), at(0, -30), NOW.plusMillis(400))).isNull();
    }

    @Test
    void aLateNetworkIsForgiven() {
        // Three frames in one moment, and a walk of ten seconds nobody heard of.
        var spot = run(0.72, 0, 3);
        assertThat(spot).isNotNull();
        assertThat(AlleyWalkPolicy.step(spot, at(0, -36), NOW.plusSeconds(10))).isNotNull();
    }

    @ParameterizedTest
    @CsvSource({
        "NaN,0,0,0,0",
        "0,Infinity,0,0,0",
        "7,0,0,0,0",
        "0,-55,0,0,0",
        "0,0,NaN,0,0",
        "0,0,0,1.5,0",
        "0,0,0,0,3",
        "0,0,0,NaN,0",
        "0,0,0,0,-1"
    })
    void nonsenseIsNot(double x, double z, double face, double pace, double air) {
        var to = new WalkRequest(AlleyPlace.ALLEY, x, z, face, pace, air, false);
        assertThat(AlleyWalkPolicy.step(null, to, NOW)).isNull();
    }

    @Test
    void theCafeIsAnotherPlace() {
        var outside = at(-3.56, -18.5);
        var inside = new WalkRequest(AlleyPlace.CAFE, -3.56, -20.7, 0, 0, 0, false);
        assertThat(AlleyWalkPolicy.step(new Spot(outside, 2.5, NOW), inside, NOW)).isNotNull();
        assertThat(AlleyWalkPolicy.apart(outside, inside)).isInfinite();
        assertThat(AlleyWalkPolicy.apart(at(0, 0), at(3, 4))).isEqualTo(5);
        assertThat(AlleyWalkPolicy.step(null, new WalkRequest(null, 0, 0, 0, 0, 0, false), NOW))
                .isNull();
    }

    @Test
    void aFullAlleyFindsPlaceByTheWellWithinHearing() {
        var spots = new ArrayList<Spot>();
        for (int i = 0; i < 12; i++) spots.add(AlleyWalkPolicy.sit(null, spots, NOW));
        assertThat(spots).extracting(Spot::at).doesNotHaveDuplicates();
        assertThat(spots.getFirst().at().seat()).isTrue();
        for (var one : spots)
            for (var other : spots)
                assertThat(AlleyWalkPolicy.apart(one.at(), other.at())).isLessThan(10);
        // Whoever asks again stays, and a place somebody walked onto is not free.
        assertThat(AlleyWalkPolicy.sit(spots.get(5), spots.subList(0, 5), NOW))
                .isSameAs(spots.get(5));
        var walker = new Spot(at(-10.2, -51), 0, NOW);
        assertThat(AlleyWalkPolicy.sit(null, List.of(walker), NOW)).isEqualTo(spots.get(1));
        assertThat(AlleyWalkPolicy.sit(null, spots, NOW)).isNotNull();
    }
}
