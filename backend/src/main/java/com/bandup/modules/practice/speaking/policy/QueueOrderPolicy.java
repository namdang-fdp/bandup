package com.bandup.modules.practice.speaking.policy;

import com.bandup.modules.practice.speaking.entity.SpeakingQueueEntry;

import java.time.Duration;
import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.PriorityQueue;
import java.util.UUID;

/** Who goes first, and how long it will take. */
public final class QueueOrderPolicy {
    private static final int STEP = 5;

    private QueueOrderPolicy() {}

    /**
     * Those at the head, then exams that are about to end, then by rank.
     *
     * @param deadlines of the exams that end soon, by session
     */
    public static Comparator<SpeakingQueueEntry> order(Map<UUID, Instant> deadlines) {
        return Comparator.comparing(SpeakingQueueEntry::isLocked, Comparator.reverseOrder())
                .thenComparing(entry -> deadlines.getOrDefault(entry.getSessionId(), Instant.MAX))
                .thenComparing(SpeakingQueueEntry::getRankAt)
                .thenComparing(SpeakingQueueEntry::getJoinedAt)
                .thenComparing(SpeakingQueueEntry::getSessionId);
    }

    /** A rank right behind the first of the others, who is about to be locked. */
    public static Instant behindFirst(List<SpeakingQueueEntry> others) {
        var first = others.getFirst().getRankAt().plusMillis(1);
        if (others.size() == 1) return first;
        var second = others.get(1).getRankAt().minusMillis(1);
        return first.isBefore(second) ? first : second;
    }

    /**
     * Minutes until a place is free, as people read them: 1, or a multiple of five, so that one
     * more learner ahead does not make the number jump.
     *
     * @param seats how many places there are
     * @param taken how long each place that is taken still is
     * @param ahead how long each of those who go first will take
     */
    public static int minutes(int seats, List<Duration> taken, List<Duration> ahead) {
        var free = new PriorityQueue<Duration>(taken);
        for (int i = taken.size(); i < seats; i++) free.add(Duration.ZERO);
        // More rooms are open than there may be now: the first to end are not given away again.
        for (int i = seats; i < taken.size(); i++) free.poll();
        if (free.isEmpty()) return STEP;
        for (var one : ahead) free.add(free.poll().plus(one));
        long seconds = free.poll().toSeconds();
        if (seconds < 120) return 1;
        return (int) Math.ceilDiv(seconds, STEP * 60L) * STEP;
    }

    /** What is probably left of a session, and never nothing. */
    public static Duration left(Duration usual, Instant startedAt, Instant now) {
        var left = usual.minus(Duration.between(startedAt, now));
        return left.compareTo(Duration.ofMinutes(1)) < 0 ? Duration.ofMinutes(1) : left;
    }
}
