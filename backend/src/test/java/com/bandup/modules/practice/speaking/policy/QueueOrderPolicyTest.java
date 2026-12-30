package com.bandup.modules.practice.speaking.policy;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.modules.practice.speaking.entity.SpeakingQueueEntry;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Stream;

class QueueOrderPolicyTest {
    private static final Instant NOON = Instant.parse("2026-12-29T05:00:00Z");
    private static final int PRO_MAX = 12 * 60;

    /** Joined this many minutes after noon. */
    private static SpeakingQueueEntry entry(int minute, int headStart) {
        var entry = new SpeakingQueueEntry();
        entry.setSessionId(UUID.randomUUID());
        entry.setJoinedAt(NOON.plusSeconds(minute * 60L));
        entry.setRankAt(entry.getJoinedAt());
        entry.startAhead(headStart);
        return entry;
    }

    private static List<SpeakingQueueEntry> sorted(
            Map<UUID, Instant> deadlines, SpeakingQueueEntry... entries) {
        return Stream.of(entries).sorted(QueueOrderPolicy.order(deadlines)).toList();
    }

    @Test
    void aHeadStartIsWorthItsMinutesAndNoMore() {
        var free = entry(0, 0);
        var elevenLater = entry(11, PRO_MAX);
        var thirteenLater = entry(13, PRO_MAX);
        assertThat(sorted(Map.of(), thirteenLater, free, elevenLater))
                .containsExactly(elevenLater, free, thirteenLater);
    }

    @Test
    void aHeadStartGrowsWhileWaitingAndNeverShrinks() {
        var bought = entry(5, 0);
        bought.startAhead(4 * 60);
        assertThat(bought.getRankAt()).isEqualTo(NOON.plusSeconds(60));
        bought.startAhead(PRO_MAX);
        assertThat(bought.getRankAt()).isEqualTo(NOON.minusSeconds(7 * 60));
        bought.startAhead(0);
        assertThat(bought.getHeadStartSeconds()).isEqualTo(PRO_MAX);
        assertThat(bought.getRankAt()).isEqualTo(NOON.minusSeconds(7 * 60));
    }

    @Test
    void theHeadIsNeverPassedAndExamsThatEndSoonComeNext() {
        var head = entry(20, 0);
        head.setLocked(true);
        var exam = entry(30, 0);
        var sooner = entry(31, 0);
        var paid = entry(10, PRO_MAX);
        var deadlines =
                Map.of(
                        exam.getSessionId(), NOON.plusSeconds(3000),
                        sooner.getSessionId(), NOON.plusSeconds(2400));
        assertThat(sorted(deadlines, paid, exam, sooner, head))
                .containsExactly(head, sooner, exam, paid);
    }

    @Test
    void aMissedCallGoesRightBehindTheNextOne() {
        var next = entry(1, 0);
        var third = entry(2, 0);
        var missed = entry(0, 0);
        missed.miss(QueueOrderPolicy.behindFirst(List.of(next, third)));
        assertThat(sorted(Map.of(), third, missed, next)).containsExactly(next, missed, third);
        missed.miss(QueueOrderPolicy.behindFirst(List.of(next)));
        assertThat(sorted(Map.of(), missed, next)).containsExactly(next, missed);
    }

    /** Minutes, separated by spaces. */
    private static List<Duration> minutes(String text) {
        return text == null
                ? List.of()
                : Stream.of(text.split(" ")).map(Long::valueOf).map(Duration::ofMinutes).toList();
    }

    @ParameterizedTest
    @CsvSource({
        // seats, taken, ahead, the answer
        "1, 1, , 1",
        "1, 2, , 5",
        "1, 5, , 5",
        "1, 6, , 10",
        "1, 3, 8, 15",
        "1, 3, 4, 10",
        "2, 1 8, 8, 10",
        "5, 8 8 8 8 3, , 5",
        "5, 8 8 8 8 3, 8 8, 10",
        // Fewer places than rooms that are open.
        "1, 2 6 8, , 10",
        "2, , , 1",
        "0, , , 5",
    })
    void theWaitIsRoughAndRoundedUp(int seats, String taken, String ahead, int answer) {
        assertThat(QueueOrderPolicy.minutes(seats, minutes(taken), minutes(ahead)))
                .isEqualTo(answer);
    }

    @Test
    void aSessionThatRunsLateIsStillNotOver() {
        var eight = Duration.ofMinutes(8);
        assertThat(QueueOrderPolicy.left(eight, NOON, NOON.plusSeconds(180)))
                .isEqualTo(Duration.ofMinutes(5));
        assertThat(QueueOrderPolicy.left(eight, NOON, NOON.plusSeconds(1200)))
                .isEqualTo(Duration.ofMinutes(1));
    }
}
