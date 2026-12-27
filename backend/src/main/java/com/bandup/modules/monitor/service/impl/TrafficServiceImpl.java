package com.bandup.modules.monitor.service.impl;

import com.bandup.modules.billing.api.BillingApi;
import com.bandup.modules.engagement.api.EngagementApi;
import com.bandup.modules.identity.api.IdentityApi;
import com.bandup.modules.monitor.dto.request.ListFailuresRequest;
import com.bandup.modules.monitor.dto.response.BusyHourResponse;
import com.bandup.modules.monitor.dto.response.FailureResponse;
import com.bandup.modules.monitor.dto.response.FunnelResponse;
import com.bandup.modules.monitor.dto.response.OnlineResponse;
import com.bandup.modules.monitor.dto.response.PageUseResponse;
import com.bandup.modules.monitor.dto.response.RetentionResponse;
import com.bandup.modules.monitor.dto.response.RouteUseResponse;
import com.bandup.modules.monitor.dto.response.TrafficDayResponse;
import com.bandup.modules.monitor.entity.DaySum;
import com.bandup.modules.monitor.entity.DayTotal;
import com.bandup.modules.monitor.entity.RouteHour;
import com.bandup.modules.monitor.entity.RouteTally;
import com.bandup.modules.monitor.entity.Visit;
import com.bandup.modules.monitor.policy.VietnamPolicy;
import com.bandup.modules.monitor.repository.CallFailureRepository;
import com.bandup.modules.monitor.repository.DayTotalRepository;
import com.bandup.modules.monitor.repository.RouteHourRepository;
import com.bandup.modules.monitor.repository.UserDayRepository;
import com.bandup.modules.monitor.repository.VisitRepository;
import com.bandup.modules.monitor.service.TrafficService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.data.domain.Limit;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.DayOfWeek;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.time.temporal.TemporalAdjusters;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.IntStream;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class TrafficServiceImpl implements TrafficService {
    private static final Duration ONLINE = Duration.ofMinutes(5);
    private static final int PEOPLE_KEPT = 90;
    private static final int FAILURES_KEPT = 14;
    private static final int WEEKS = 8;
    private static final int MOST_PEOPLE = 100;
    private static final int MOST_PAGES = 30;

    VisitRepository visits;
    UserDayRepository people;
    DayTotalRepository totals;
    RouteHourRepository routes;
    CallFailureRepository failures;
    IdentityApi identity;
    EngagementApi engagement;
    BillingApi billing;

    @Override
    @Transactional(readOnly = true)
    public OnlineResponse online() {
        var now = Instant.now();
        var today = VietnamPolicy.day(now);
        var latest = new LinkedHashMap<UUID, Visit>();
        for (var visit : visits.findBySeenAtAfterOrderBySeenAtDesc(now.minus(ONLINE)))
            latest.putIfAbsent(visit.getUserId(), visit);
        var shown = latest.values().stream().limit(MOST_PEOPLE).toList();
        var names = identity.displayNames(shown.stream().map(Visit::getUserId).toList());
        return new OnlineResponse(
                latest.size(),
                people.countPeople(today, today),
                people.countPeople(today.minusDays(6), today),
                people.countPeople(today.minusDays(29), today),
                shown.stream()
                        .map(visit ->
                                new OnlineResponse.Someone(
                                        visit.getUserId(),
                                        names.get(visit.getUserId()),
                                        visit.getPage(),
                                        visit.getStartedAt(),
                                        visit.getSeenAt()))
                        .toList());
    }

    @Override
    @Transactional(readOnly = true)
    public List<TrafficDayResponse> days(LocalDate from, LocalDate to) {
        VietnamPolicy.check(from, to, 366);
        var closed =
                totals.findByDayBetween(from, to).stream()
                        .collect(Collectors.toMap(DayTotal::getDay, day -> day));
        var joined =
                identity
                        .joined(VietnamPolicy.start(from), VietnamPolicy.start(to.plusDays(1)))
                        .values()
                        .stream()
                        .collect(Collectors.groupingBy(VietnamPolicy::day, Collectors.counting()));
        var today = VietnamPolicy.day(Instant.now());
        return from.datesUntil(to.plusDays(1))
                .map(day -> {
                    var total = closed.get(day);
                    // Only the last two days can still be open.
                    if (total == null)
                        total =
                                day.isBefore(today.minusDays(1)) || day.isAfter(today)
                                        ? new DayTotal(day, 0, 0, 0, 0, 0)
                                        : count(day);
                    return new TrafficDayResponse(
                            day,
                            total.getPeople(),
                            joined.getOrDefault(day, 0L),
                            total.getVisits(),
                            total.getSeconds(),
                            total.getCalls(),
                            total.getFailed());
                })
                .toList();
    }

    private DayTotal count(LocalDate day) {
        var from = VietnamPolicy.start(day);
        var to = VietnamPolicy.start(day.plusDays(1));
        var sum = people.sums(day, day).stream().findFirst().orElse(new DaySum(day, 0, 0));
        var calls = routes.findByHourGreaterThanEqualAndHourLessThan(from, to);
        return new DayTotal(
                day,
                (int) sum.people(),
                (int) visits.countByStartedAtGreaterThanEqualAndStartedAtLessThan(from, to),
                sum.seconds(),
                calls.stream().mapToLong(RouteHour::getCalls).sum(),
                calls.stream().mapToLong(RouteHour::getFailed).sum());
    }

    @Override
    @Transactional(readOnly = true)
    public List<BusyHourResponse> hours() {
        var today = VietnamPolicy.day(Instant.now());
        var counts =
                visits
                        .hours(
                                VietnamPolicy.start(today.minusDays(27)),
                                VietnamPolicy.start(today.plusDays(1)))
                        .stream()
                        .map(hour -> hour.hour().atZone(VietnamPolicy.ZONE))
                        .collect(
                                Collectors.groupingBy(
                                        at -> at.getDayOfWeek().getValue() * 24 + at.getHour(),
                                        TreeMap::new,
                                        Collectors.counting()));
        return counts.entrySet().stream()
                .map(entry ->
                        new BusyHourResponse(
                                entry.getKey() / 24, entry.getKey() % 24, entry.getValue()))
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<PageUseResponse> pages(LocalDate from, LocalDate to) {
        VietnamPolicy.check(from, to, PEOPLE_KEPT);
        return visits
                .pages(
                        VietnamPolicy.start(from),
                        VietnamPolicy.start(to.plusDays(1)),
                        Limit.of(MOST_PAGES))
                .stream()
                .map(page ->
                        new PageUseResponse(
                                page.page(), page.people(), page.visits(), page.seconds()))
                .toList();
    }

    private record Route(String method, String path) {}

    @Override
    @Transactional(readOnly = true)
    public List<RouteUseResponse> routes(LocalDate from, LocalDate to) {
        VietnamPolicy.check(from, to, PEOPLE_KEPT);
        return routes
                .findByHourGreaterThanEqualAndHourLessThan(
                        VietnamPolicy.start(from), VietnamPolicy.start(to.plusDays(1)))
                .stream()
                .collect(
                        Collectors.toMap(
                                row -> new Route(row.getMethod(), row.getRoute()),
                                RouteHour::tally,
                                RouteTally::plus))
                .entrySet()
                .stream()
                .map(entry -> {
                    var tally = entry.getValue();
                    return new RouteUseResponse(
                            entry.getKey().method(),
                            entry.getKey().path(),
                            tally.getCalls(),
                            tally.getRefused(),
                            tally.getFailed(),
                            tally.getTotalMs() / tally.getCalls(),
                            tally.percentile(0.5),
                            tally.percentile(0.95),
                            tally.getMaxMs());
                })
                .sorted(Comparator.comparingLong(RouteUseResponse::calls).reversed())
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<RetentionResponse> retention() {
        var now = Instant.now();
        var thisWeek = week(VietnamPolicy.day(now));
        var first = thisWeek.minusWeeks(WEEKS - 1);
        var joined = identity.joined(VietnamPolicy.start(first), now);
        // Who came in which week. Weeks are counted from the first one.
        var came = new HashMap<Integer, Set<UUID>>();
        if (!joined.isEmpty())
            for (var day : people.findDays(first, joined.keySet()))
                came.computeIfAbsent(weeks(first, day.day()), week -> new HashSet<>())
                        .add(day.userId());
        return IntStream.range(0, WEEKS)
                .mapToObj(week -> {
                    var members =
                            joined.entrySet().stream()
                                    .filter(entry ->
                                            weeks(first, VietnamPolicy.day(entry.getValue()))
                                                    == week)
                                    .map(Map.Entry::getKey)
                                    .collect(Collectors.toSet());
                    var back =
                            IntStream.range(week, WEEKS)
                                    .mapToObj(later ->
                                            (int)
                                                    came.getOrDefault(later, Set.of()).stream()
                                                            .filter(members::contains)
                                                            .count())
                                    .toList();
                    return new RetentionResponse(first.plusWeeks(week), members.size(), back);
                })
                .toList();
    }

    private static LocalDate week(LocalDate day) {
        return day.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
    }

    private static int weeks(LocalDate first, LocalDate day) {
        return (int) ChronoUnit.WEEKS.between(first, day);
    }

    @Override
    @Transactional(readOnly = true)
    public FunnelResponse funnel(LocalDate from, LocalDate to) {
        VietnamPolicy.check(from, to, 366);
        var joined =
                identity.joined(VietnamPolicy.start(from), VietnamPolicy.start(to.plusDays(1)))
                        .keySet();
        if (joined.isEmpty()) return new FunnelResponse(0, 0, 0);
        return new FunnelResponse(
                joined.size(), engagement.learned(joined).size(), billing.buyers(joined).size());
    }

    @Override
    @Transactional(readOnly = true)
    public Page<FailureResponse> failures(ListFailuresRequest request) {
        return failures.search(
                        request.req(),
                        request.userId(),
                        PageRequest.of(request.page(), request.size()))
                .map(row ->
                        new FailureResponse(
                                row.getId(),
                                row.getRequestId(),
                                row.getMethod(),
                                row.getRoute(),
                                row.getUserId(),
                                row.getKind(),
                                row.getPlace(),
                                row.getFailedAt()));
    }

    @Override
    @Transactional
    public void keep(Instant now) {
        var today = VietnamPolicy.day(now);
        var oldest = today.minusDays(PEOPLE_KEPT);
        var next =
                totals.findFirstByOrderByDayDesc()
                        .map(total -> total.getDay().plusDays(1))
                        .filter(day -> day.isAfter(oldest))
                        .orElse(oldest);
        for (var day = next; day.isBefore(today); day = day.plusDays(1)) totals.save(count(day));
        var before = VietnamPolicy.start(oldest);
        visits.deleteOld(before);
        people.deleteOld(oldest);
        routes.deleteOld(before);
        failures.deleteOld(now.minus(Duration.ofDays(FAILURES_KEPT)));
    }
}
