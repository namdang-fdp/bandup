package com.bandup.modules.monitor.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;

import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.Instant;

/** Calls of one route within one hour. Pending calls are added, so two writes never overwrite. */
@Entity
@Table(schema = "monitor", name = "route_hour")
@IdClass(RouteHour.Key.class)
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class RouteHour {
    public record Key(Instant hour, String method, String route) {}

    @Id private Instant hour;
    @Id private String method;
    @Id private String route;
    private long calls;

    /** Answered 4xx. */
    private long refused;

    /** Answered 5xx. */
    private long failed;

    private long totalMs;
    private long maxMs;

    @Column(name = "under_100")
    private long under100;

    @Column(name = "under_300")
    private long under300;

    @Column(name = "under_1000")
    private long under1000;

    @Column(name = "under_3000")
    private long under3000;

    @Column(name = "under_10000")
    private long under10000;

    private long slower;

    public RouteHour(Key key) {
        hour = key.hour();
        method = key.method();
        route = key.route();
    }

    public void add(RouteTally tally) {
        calls += tally.getCalls();
        refused += tally.getRefused();
        failed += tally.getFailed();
        totalMs += tally.getTotalMs();
        maxMs = Math.max(maxMs, tally.getMaxMs());
        var times = tally.getTimes();
        under100 += times[0];
        under300 += times[1];
        under1000 += times[2];
        under3000 += times[3];
        under10000 += times[4];
        slower += times[5];
    }

    public RouteTally tally() {
        return new RouteTally(
                calls,
                refused,
                failed,
                totalMs,
                maxMs,
                new long[] {under100, under300, under1000, under3000, under10000, slower});
    }
}
