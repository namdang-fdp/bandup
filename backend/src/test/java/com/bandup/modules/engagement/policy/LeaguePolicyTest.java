package com.bandup.modules.engagement.policy;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.modules.engagement.enumType.Division;
import com.bandup.modules.engagement.enumType.LeagueOutcome;

import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.stream.Collectors;
import java.util.stream.IntStream;

class LeaguePolicyTest {
    static String outcomes(Division division, Integer... xp) {
        var all = List.of(xp);
        return all.stream()
                .map(one -> LeaguePolicy.outcome(one, division, all).name())
                .collect(Collectors.joining(" "));
    }

    @Test
    void aWeekClosesAtFourOnMondayInVietnam() {
        var monday = LocalDate.of(2026, 3, 9);
        assertThat(LeaguePolicy.week(Instant.parse("2026-03-08T20:59:59Z")))
                .isEqualTo(monday.minusWeeks(1));
        assertThat(LeaguePolicy.week(Instant.parse("2026-03-08T21:00:00Z"))).isEqualTo(monday);
        assertThat(LeaguePolicy.calendarWeek(Instant.parse("2026-03-08T17:00:00Z")))
                .isEqualTo(monday);
        assertThat(LeaguePolicy.end(monday.minusWeeks(1)))
                .isEqualTo(Instant.parse("2026-03-08T17:00:00Z"));
    }

    @Test
    void groupsAreAsFewAndAsEvenAsPossible() {
        for (int learners = 5; learners <= 200; learners++) {
            int all = learners;
            var sizes =
                    IntStream.range(0, learners)
                            .boxed()
                            .collect(
                                    Collectors.groupingBy(
                                            i -> LeaguePolicy.group(i, all),
                                            Collectors.counting()));
            assertThat(sizes).hasSize((learners + 29) / 30);
            assertThat(sizes.values()).allMatch(size -> size >= 5 && size <= 30);
            long smallest = sizes.values().stream().min(Long::compare).orElseThrow();
            assertThat(sizes.values()).allMatch(size -> size - smallest <= 1);
        }
    }

    @Test
    void aFifthGoesUpAndAFifthGoesDown() {
        assertThat(outcomes(Division.SILVER, 50, 40, 30, 20, 10))
                .isEqualTo("UP STAY STAY STAY DOWN");
        assertThat(outcomes(Division.BRONZE, 50, 40, 30, 20, 10))
                .isEqualTo("UP STAY STAY STAY STAY");
        assertThat(outcomes(Division.GOLD, 50, 40, 30, 20, 10))
                .isEqualTo("STAY STAY STAY STAY DOWN");
        var thirty = IntStream.rangeClosed(1, 30).boxed().toList();
        assertThat(thirty.stream().map(xp -> LeaguePolicy.outcome(xp, Division.SILVER, thirty)))
                .filteredOn(outcome -> outcome != LeagueOutcome.STAY)
                .hasSize(12);
    }

    @Test
    void equalXpGoesUpTogetherAndStaysTogether() {
        assertThat(outcomes(Division.SILVER, 50, 50, 30, 20, 10)).isEqualTo("UP UP STAY STAY DOWN");
        assertThat(outcomes(Division.SILVER, 50, 40, 30, 10, 10))
                .isEqualTo("UP STAY STAY STAY STAY");
        assertThat(outcomes(Division.SILVER, 9, 9, 9, 9, 9)).isEqualTo("UP UP UP UP UP");
        assertThat(outcomes(Division.SILVER, 0, 0, 0, 0, 0)).isEqualTo("STAY STAY STAY STAY STAY");
        assertThat(LeaguePolicy.rank(30, List.of(50, 40, 40, 30))).isEqualTo(4);
        assertThat(LeaguePolicy.rank(40, List.of(50, 40, 40, 30))).isEqualTo(2);
    }
}
