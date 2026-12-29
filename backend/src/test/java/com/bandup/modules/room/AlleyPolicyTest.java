package com.bandup.modules.room;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.modules.room.policy.AlleyPolicy;
import com.bandup.modules.room.policy.AlleyPolicy.Alley;

import org.junit.jupiter.api.Test;

import java.time.Duration;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.IntStream;

class AlleyPolicyTest {
    private static final AlleyPolicy POLICY =
            new AlleyPolicy(
                    12,
                    Duration.ZERO,
                    Duration.ZERO,
                    Duration.ZERO,
                    Duration.ZERO,
                    Duration.ZERO,
                    Duration.ZERO,
                    15,
                    Duration.ZERO,
                    Duration.ZERO,
                    3,
                    Duration.ZERO,
                    Duration.ZERO);

    private static Alley alley(int id, int from, int people) {
        return new Alley(
                id(id),
                IntStream.range(from, from + people)
                        .mapToObj(AlleyPolicyTest::id)
                        .collect(Collectors.toSet()));
    }

    private static UUID id(int number) {
        return new UUID(0, number);
    }

    @Test
    void theFullestWithAPlaceLeftWins() {
        var open = List.of(alley(1, 100, 3), alley(2, 200, 11), alley(3, 300, 12));
        assertThat(POLICY.choose(open, Set.of(), Set.of())).contains(id(2));
    }

    @Test
    void aFriendCountsMoreThanACrowdButNotMoreThanAPlace() {
        var open = List.of(alley(1, 100, 2), alley(2, 200, 11), alley(3, 300, 12));
        assertThat(POLICY.choose(open, Set.of(id(100)), Set.of())).contains(id(1));
        assertThat(POLICY.choose(open, Set.of(id(300)), Set.of())).contains(id(2));
    }

    @Test
    void neverNextToSomebodyBlocked() {
        var open = List.of(alley(1, 100, 2), alley(2, 200, 5));
        assertThat(POLICY.choose(open, Set.of(id(200)), Set.of(id(201)))).contains(id(1));
        assertThat(POLICY.choose(open, Set.of(), Set.of(id(201), id(100)))).isEmpty();
        assertThat(POLICY.choose(List.of(), Set.of(), Set.of())).isEmpty();
    }
}
