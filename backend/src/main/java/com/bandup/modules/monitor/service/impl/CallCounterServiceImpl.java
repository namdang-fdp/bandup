package com.bandup.modules.monitor.service.impl;

import com.bandup.common.request.RequestObserver;
import com.bandup.modules.monitor.entity.CallFailure;
import com.bandup.modules.monitor.entity.RouteHour;
import com.bandup.modules.monitor.entity.RouteTally;
import com.bandup.modules.monitor.repository.CallFailureRepository;
import com.bandup.modules.monitor.repository.RouteHourRepository;
import com.bandup.modules.monitor.service.CallCounterService;

import jakarta.annotation.PreDestroy;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.experimental.NonFinal;
import lombok.extern.slf4j.Slf4j;

import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Slf4j
@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class CallCounterServiceImpl implements CallCounterService, RequestObserver {
    private static final Duration RECENT = Duration.ofMinutes(10);
    private static final int MOST_FAILURES = 500;

    RouteHourRepository hours;
    CallFailureRepository failures;
    TransactionTemplate transaction;

    private record Minute(Instant start, Map<String, RouteTally> routes) {}

    ArrayDeque<Minute> minutes = new ArrayDeque<>();

    @NonFinal Map<RouteHour.Key, RouteTally> pending = new HashMap<>();
    @NonFinal List<CallFailure> broken = new ArrayList<>();

    @Override
    public synchronized void observe(Call call) {
        var now = Instant.now();
        pending.computeIfAbsent(
                        new RouteHour.Key(
                                now.truncatedTo(ChronoUnit.HOURS), call.method(), call.route()),
                        key -> new RouteTally())
                .count(call.status(), call.ms());
        minute(now)
                .routes()
                .computeIfAbsent(call.method() + " " + call.route(), key -> new RouteTally())
                .count(call.status(), call.ms());
        if (call.failure() == null || broken.size() >= MOST_FAILURES) return;
        var row = new CallFailure();
        row.setRequestId(call.requestId());
        row.setMethod(call.method());
        row.setRoute(call.route());
        row.setUserId(call.userId());
        row.setKind(call.failure().kind());
        row.setPlace(call.failure().place());
        row.setFailedAt(now);
        broken.add(row);
    }

    private Minute minute(Instant now) {
        var start = now.truncatedTo(ChronoUnit.MINUTES);
        if (minutes.isEmpty() || minutes.getLast().start().isBefore(start))
            minutes.add(new Minute(start, new HashMap<>()));
        forget(now);
        return minutes.getLast();
    }

    private void forget(Instant now) {
        while (!minutes.isEmpty() && minutes.getFirst().start().isBefore(now.minus(RECENT)))
            minutes.removeFirst();
    }

    @Override
    public synchronized Map<String, RouteTally> recent() {
        forget(Instant.now());
        var sum = new HashMap<String, RouteTally>();
        for (var minute : minutes)
            minute.routes().forEach((route, tally) -> sum.merge(route, tally, RouteTally::plus));
        return sum;
    }

    @Override
    @PreDestroy
    public void flush() {
        Map<RouteHour.Key, RouteTally> counted;
        List<CallFailure> failed;
        synchronized (this) {
            counted = pending;
            failed = broken;
            pending = new HashMap<>();
            broken = new ArrayList<>();
        }
        if (counted.isEmpty() && failed.isEmpty()) return;
        try {
            transaction.executeWithoutResult(status -> {
                counted.forEach((key, tally) -> {
                    var row = hours.findById(key).orElseGet(() -> new RouteHour(key));
                    row.add(tally);
                    hours.save(row);
                });
                failures.saveAll(failed);
            });
        } catch (RuntimeException e) {
            log.warn("Calls stay in memory: {}", e.getClass().getSimpleName());
            // The failures are lost. They are in the log, and a second try could repeat one.
            synchronized (this) {
                counted.forEach((key, tally) -> pending.merge(key, tally, RouteTally::plus));
            }
        }
    }
}
