package com.bandup.modules.room.policy;

import com.bandup.modules.room.dto.request.WalkRequest;

import java.time.Duration;
import java.time.Instant;

/**
 * Which steps are believed. Nothing here needs to know the walls: walking into a house hurts
 * nobody.
 */
public final class AlleyWalkPolicy {
    /** One and a half times as fast as running, which is 3.6 metres a second in player.ts. */
    static final double FASTEST = 3.6 * 1.5;

    /** Metres nobody has to have had time for: sitting down, a door, frames that come in a heap. */
    static final double SLACK = 2.5;

    /** From one end of the alley to the other, for who comes back after losing the network. */
    private static final double FARTHEST = 60;

    private static final double HIGHEST = 1;

    private AlleyWalkPolicy() {}

    /**
     * @param credit metres they may still go without waiting
     */
    public record Spot(WalkRequest at, double credit, Instant since) {}

    /** Null when the step is not possible. The first one may be anywhere in a place. */
    public static Spot step(Spot from, WalkRequest to, Instant now) {
        if (!possible(to)) return null;
        if (from == null) return new Spot(to, SLACK, now);
        double seconds = Duration.between(from.since(), now).toMillis() / 1000.0;
        double credit = Math.min(FARTHEST, from.credit() + seconds * FASTEST);
        double left = credit - distance(from.at(), to);
        return left < 0 ? null : new Spot(to, left, now);
    }

    private static boolean possible(WalkRequest at) {
        return at.place() != null
                && at.place().holds(at.x(), at.z())
                && Double.isFinite(at.face())
                && at.pace() >= 0
                && at.pace() <= 1
                && at.air() >= 0
                && at.air() <= HIGHEST;
    }

    /** Both places use the same metres, so a door is a step like any other. */
    private static double distance(WalkRequest from, WalkRequest to) {
        return Math.hypot(to.x() - from.x(), to.z() - from.z());
    }

    /** How far apart two people are for each other's voices; endless through the café's wall. */
    public static double apart(WalkRequest a, WalkRequest b) {
        return a.place() == b.place() ? distance(a, b) : Double.POSITIVE_INFINITY;
    }
}
