package com.bandup.modules.room.policy;

import com.bandup.modules.room.dto.request.WalkRequest;
import com.bandup.modules.room.enumType.AlleyPlace;

import java.time.Duration;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.stream.IntStream;
import java.util.stream.Stream;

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

    /**
     * For who comes without the 3D scene: the bench by the well, then the ground around the well,
     * looking at it. Enough for a full alley, and all of it within hearing. The map is in the
     * frontend, whose alley.test.ts checks that these places are free.
     */
    static final List<WalkRequest> WELL =
            Stream.concat(
                            Stream.of(seat(-10.35, -51.1), seat(-9.65, -51.1)),
                            IntStream.range(0, 10).mapToObj(AlleyWalkPolicy::aroundWell))
                    .toList();

    /** Closer than this to somebody, a place counts as taken. */
    private static final double TAKEN = 0.4;

    private AlleyWalkPolicy() {}

    private static WalkRequest seat(double x, double z) {
        return new WalkRequest(AlleyPlace.ALLEY, x, z, 0, 0, 0, true);
    }

    private static WalkRequest aroundWell(int index) {
        double turn = 2 * Math.PI * index / 10;
        double x = -14.3 + 1.9 * Math.cos(turn);
        double z = -46.2 + 1.9 * Math.sin(turn);
        double face = Math.atan2(-Math.cos(turn), -Math.sin(turn));
        return new WalkRequest(AlleyPlace.ALLEY, x, z, face, 0, 0, false);
    }

    /** The first free place by the well. Whoever has one already keeps it. */
    public static Spot sit(Spot mine, Collection<Spot> others, Instant now) {
        if (mine != null && WELL.contains(mine.at())) return mine;
        var place =
                WELL.stream()
                        .filter(at ->
                                others.stream().noneMatch(other -> apart(at, other.at()) < TAKEN))
                        .findFirst()
                        .orElse(WELL.getLast());
        return new Spot(place, SLACK, now);
    }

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
