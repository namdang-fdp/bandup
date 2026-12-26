package com.bandup.modules.room.service.impl;

import com.bandup.modules.community.api.CommunityApi;
import com.bandup.modules.identity.api.IdentityApi;
import com.bandup.modules.room.dto.response.RoomRankResponse;
import com.bandup.modules.room.dto.response.StudyStatsResponse;
import com.bandup.modules.room.entity.StudySession;
import com.bandup.modules.room.policy.FocusPolicy;
import com.bandup.modules.room.repository.StudyIntervalRepository;
import com.bandup.modules.room.repository.StudySessionRepository;
import com.bandup.modules.room.repository.StudyTaskRepository;
import com.bandup.modules.room.service.RoomAccessService;
import com.bandup.modules.room.service.StatsService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.UUID;
import java.util.stream.Stream;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class StatsServiceImpl implements StatsService {
    private static final int DAYS = 30;
    private static final int MONTHS = 12;

    StudyIntervalRepository intervals;
    StudySessionRepository sessions;
    StudyTaskRepository tasks;
    RoomAccessService access;
    CommunityApi community;
    IdentityApi identity;

    @Override
    @Transactional(readOnly = true)
    public StudyStatsResponse of(UUID userId) {
        var now = Instant.now();
        var zone = identity.timeZone(userId);
        var today = LocalDate.ofInstant(now, zone);
        var firstMonth = YearMonth.from(today).minusMonths(MONTHS - 1);
        var byDay = new HashMap<LocalDate, Long>();
        long running = 0;
        for (var span :
                intervals.findSpans(userId, firstMonth.atDay(1).atStartOfDay(zone).toInstant())) {
            var end = span.endedAt() == null ? now : span.endedAt();
            if (span.endedAt() == null)
                running = FocusPolicy.within(span.startedAt(), null, span.startedAt(), now);
            FocusPolicy.byDay(span.startedAt(), end, zone)
                    .forEach((day, seconds) -> byDay.merge(day, seconds, Long::sum));
        }
        var byMonth = new HashMap<YearMonth, Long>();
        byDay.forEach((day, seconds) -> byMonth.merge(YearMonth.from(day), seconds, Long::sum));
        long current =
                running + sessions.findRunning(userId).map(StudySession::getFocusSeconds).orElse(0);
        return new StudyStatsResponse(
                Stream.iterate(today.minusDays(DAYS - 1), day -> day.plusDays(1))
                        .limit(DAYS)
                        .map(day -> new StudyStatsResponse.Day(day, byDay.getOrDefault(day, 0L)))
                        .toList(),
                Stream.iterate(firstMonth, month -> month.plusMonths(1))
                        .limit(MONTHS)
                        .map(month ->
                                new StudyStatsResponse.Month(
                                        month.toString(), byMonth.getOrDefault(month, 0L)))
                        .toList(),
                sessions.sumFocus(userId) + running,
                Math.max(sessions.longest(userId), current),
                tasks.countDone(userId));
    }

    @Override
    @Transactional(readOnly = true)
    public List<RoomRankResponse> ranking(UUID actorId, UUID roomId) {
        access.joined(actorId, roomId);
        var now = Instant.now();
        var monday = FocusPolicy.weekStart(now);
        var hidden = community.blocked(actorId);
        var seconds = new HashMap<UUID, Long>();
        for (var span : intervals.findSpansIn(roomId, monday)) {
            if (hidden.contains(span.userId())) continue;
            seconds.merge(
                    span.userId(),
                    FocusPolicy.within(span.startedAt(), span.endedAt(), monday, now),
                    Long::sum);
        }
        var names = identity.displayNames(seconds.keySet());
        return seconds.entrySet().stream()
                .filter(one -> one.getValue() > 0 && names.containsKey(one.getKey()))
                .map(one ->
                        new RoomRankResponse(
                                one.getKey(),
                                names.get(one.getKey()),
                                one.getKey().equals(actorId),
                                one.getValue()))
                .sorted(
                        Comparator.comparingLong(RoomRankResponse::seconds)
                                .reversed()
                                .thenComparing(RoomRankResponse::displayName))
                .toList();
    }
}
