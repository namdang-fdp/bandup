package com.bandup.modules.monitor.entity;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.util.Arrays;

/** Counts of calls and a rough distribution of how long they took. Not safe between threads. */
@Getter
@NoArgsConstructor
@AllArgsConstructor
public class RouteTally {
    /** Upper ends in milliseconds. The last group has none. */
    private static final long[] ENDS = {100, 300, 1000, 3000, 10000};

    private long calls;
    private long refused;
    private long failed;
    private long totalMs;
    private long maxMs;
    private long[] times = new long[ENDS.length + 1];

    public void count(int status, long ms) {
        calls++;
        if (status >= 500) failed++;
        else if (status >= 400) refused++;
        totalMs += ms;
        maxMs = Math.max(maxMs, ms);
        int group = 0;
        while (group < ENDS.length && ms >= ENDS[group]) group++;
        times[group]++;
    }

    public RouteTally plus(RouteTally other) {
        var sum = new long[times.length];
        Arrays.setAll(sum, i -> times[i] + other.times[i]);
        return new RouteTally(
                calls + other.calls,
                refused + other.refused,
                failed + other.failed,
                totalMs + other.totalMs,
                Math.max(maxMs, other.maxMs),
                sum);
    }

    /** The time within which that share of the calls was answered, estimated within its group. */
    public long percentile(double share) {
        double wanted = calls * share;
        double before = 0;
        for (int i = 0; i < times.length; i++) {
            if (times[i] == 0 || before + times[i] < wanted) {
                before += times[i];
                continue;
            }
            long start = i == 0 ? 0 : ENDS[i - 1];
            long end = i == ENDS.length ? maxMs : Math.min(ENDS[i], maxMs);
            return Math.round(start + (end - start) * (wanted - before) / times[i]);
        }
        return maxMs;
    }
}
