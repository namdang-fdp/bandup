package com.bandup.modules.engagement.policy;

import com.bandup.modules.engagement.enumType.Division;
import com.bandup.modules.engagement.enumType.LeagueOutcome;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Collection;

/** When a week begins and ends, how big groups are and who moves. */
public final class LeaguePolicy {
    public static final int GROUP_MIN = 5;
    public static final int GROUP_MAX = 30;

    /** The league runs on one clock, although each learner's days follow their own. */
    public static final ZoneId ZONE = ZoneId.of("Asia/Ho_Chi_Minh");

    /** How long a finished week waits for answers that were sent late. */
    private static final Duration GRACE = Duration.ofHours(4);

    /** One in this many goes up, and as many go down. */
    private static final int MOVING = 5;

    private LeaguePolicy() {}

    /** The Monday of the week that should be open now. */
    public static LocalDate week(Instant now) {
        return calendarWeek(now.minus(GRACE));
    }

    public static LocalDate calendarWeek(Instant now) {
        return StreakPolicy.monday(LocalDate.ofInstant(now, ZONE));
    }

    public static Instant start(LocalDate monday) {
        return monday.atStartOfDay(ZONE).toInstant();
    }

    public static Instant end(LocalDate monday) {
        return start(monday.plusWeeks(1));
    }

    /** The group of one of so many learners in order: as few groups as possible, equally big. */
    public static int group(int index, int learners) {
        return index * Math.ceilDiv(learners, GROUP_MAX) / learners;
    }

    /** Equal XP is an equal rank. */
    public static int rank(int xp, Collection<Integer> all) {
        return 1 + (int) all.stream().filter(other -> other > xp).count();
    }

    /**
     * Equal XP at the line goes up together and stays together. Nobody goes up without XP.
     *
     * @param all the XP of the whole group, this learner's included
     */
    public static LeagueOutcome outcome(int xp, Division division, Collection<Integer> all) {
        int moving = all.size() / MOVING;
        if (xp > 0 && rank(xp, all) <= moving)
            return division == Division.GOLD ? LeagueOutcome.STAY : LeagueOutcome.UP;
        long notAbove = all.stream().filter(other -> other <= xp).count();
        return notAbove <= moving && division != Division.BRONZE
                ? LeagueOutcome.DOWN
                : LeagueOutcome.STAY;
    }
}
