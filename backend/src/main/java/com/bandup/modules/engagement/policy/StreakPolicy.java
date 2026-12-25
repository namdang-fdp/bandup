package com.bandup.modules.engagement.policy;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.temporal.TemporalAdjusters;
import java.util.List;

/**
 * Days studied in a row, where one missed day a week, Monday to Sunday, does no harm. Worked out
 * from all days at once, so the order in which they became known does not matter.
 */
public final class StreakPolicy {
    /**
     * @param current days studied, without the rested ones
     * @param since the first day of the current streak, null without one
     */
    public record Streak(int current, int longest, LocalDate since) {}

    private StreakPolicy() {}

    /** The days must be sorted, without repeats and not after today. */
    public static Streak of(List<LocalDate> days, LocalDate today) {
        int start = 0;
        int longest = 0;
        LocalDate missed = null;
        int afterMissed = 0;
        for (int i = 0; i <= days.size() && !days.isEmpty(); i++) {
            // The last round looks at what was missed since; today is not over yet.
            var next = i < days.size() ? days.get(i) : today;
            var from = i == 0 ? next : days.get(i - 1).plusDays(1);
            for (var day = from; day.isBefore(next); day = day.plusDays(1)) {
                if (missed != null && monday(missed).equals(monday(day)))
                    start = Math.max(start, afterMissed);
                missed = day;
                afterMissed = i;
                if (start == i) break;
            }
            if (i < days.size()) longest = Math.max(longest, i - start + 1);
        }
        int current = days.size() - start;
        return new Streak(current, longest, current == 0 ? null : days.get(start));
    }

    public static LocalDate monday(LocalDate day) {
        return day.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
    }
}
