package com.bandup.modules.intake;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.modules.intake.policy.SamplePolicy;

import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.UUID;
import java.util.stream.Stream;

class SamplePolicyTest {
    private static List<UUID> items(int count) {
        return Stream.generate(UUID::randomUUID).limit(count).toList();
    }

    @Test
    void aTenthButThreeToTen() {
        var sizes =
                Stream.of(0, 1, 3, 4, 30, 31, 40, 100, 101, 200)
                        .map(count ->
                                SamplePolicy.pick(
                                                UUID.randomUUID(), UUID.randomUUID(), items(count))
                                        .size());
        assertThat(sizes).containsExactly(0, 1, 3, 3, 3, 4, 4, 10, 10, 10);
    }

    @Test
    void theSameForOneReviewerAndOthersForAnother() {
        var sent = UUID.randomUUID();
        var reviewer = UUID.randomUUID();
        var items = items(200);
        var picked = SamplePolicy.pick(sent, reviewer, items);
        assertThat(SamplePolicy.pick(sent, reviewer, items.reversed())).isEqualTo(picked);
        assertThat(SamplePolicy.pick(sent, UUID.randomUUID(), items)).isNotEqualTo(picked);
        assertThat(SamplePolicy.pick(UUID.randomUUID(), reviewer, items)).isNotEqualTo(picked);
    }

    @Test
    void losingOneItemKeepsTheOthers() {
        var sent = UUID.randomUUID();
        var reviewer = UUID.randomUUID();
        var items = items(35);
        var picked = SamplePolicy.pick(sent, reviewer, items);
        var rest = items.stream().filter(item -> !item.equals(picked.getFirst())).toList();
        assertThat(SamplePolicy.pick(sent, reviewer, rest))
                .containsAll(picked.subList(1, picked.size()));
    }
}
