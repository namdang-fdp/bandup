package com.bandup.modules.engagement.service.impl;

import com.bandup.modules.engagement.entity.Activity;
import com.bandup.modules.engagement.entity.GoalSetting;
import com.bandup.modules.engagement.enumType.ActivitySource;
import com.bandup.modules.engagement.policy.ActivityPolicy;
import com.bandup.modules.engagement.policy.XpPolicy;
import com.bandup.modules.engagement.repository.ActivityRepository;
import com.bandup.modules.engagement.repository.DailyActivityRepository;
import com.bandup.modules.engagement.repository.GoalSettingRepository;
import com.bandup.modules.engagement.repository.XpItemRepository;
import com.bandup.modules.engagement.repository.XpTotalRepository;
import com.bandup.modules.engagement.service.AchievementService;
import com.bandup.modules.engagement.service.ActivityService;
import com.bandup.modules.engagement.service.ActivityService.Piece;
import com.bandup.modules.identity.api.IdentityApi;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.TreeMap;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class ActivityServiceImpl implements ActivityService {
    ActivityRepository activities;
    DailyActivityRepository days;
    GoalSettingRepository settings;
    XpItemRepository items;
    XpTotalRepository totals;
    AchievementService achievements;
    IdentityApi identity;

    @Override
    @Transactional
    public void record(ActivitySource source, UUID sourceId, UUID userId, List<Piece> pieces) {
        var now = Instant.now();
        // One event of a learner at a time: two on different days could each miss a badge that only
        // both together reach.
        totals.insertIfAbsent(userId, now);
        var total = totals.findLockedByUserId(userId).orElseThrow();
        // Asked first, as another time zone since then would give the same source other days.
        if (activities.existsBySourceAndSourceId(source, sourceId)) return;
        var zone = identity.timeZone(userId);
        var target = settings.findById(userId).map(GoalSetting::getTargetMinutes).orElse(null);
        var byDay =
                pieces.stream()
                        .collect(
                                Collectors.groupingBy(
                                        piece ->
                                                LocalDate.ofInstant(
                                                        piece.at().isAfter(now) ? now : piece.at(),
                                                        zone),
                                        TreeMap::new,
                                        Collectors.toList()));
        byDay.forEach((day, some) -> {
            int seconds = (int) (some.stream().mapToLong(Piece::millis).sum() / 1000);
            int answers = some.stream().mapToInt(Piece::answers).sum();
            days.insertIfAbsent(userId, day, target, now);
            // The learner may be changing the goal of this day.
            var daily = days.findLockedByUserIdAndActivityDate(userId, day).orElseThrow();
            activities.insertIfAbsent(
                    source,
                    sourceId,
                    day,
                    userId,
                    seconds,
                    answers,
                    now,
                    source == ActivitySource.SENTENCE ? some.getFirst().at() : null);
            some.forEach(
                    piece -> items.insertOrRaise(userId, day, source, piece.item(), piece.xp()));
            var all = activities.practised(userId, day);
            var words = all.stream().filter(a -> a.getSource() == ActivitySource.WORDS).toList();
            int studied = ActivityPolicy.seconds(all);
            daily.count(
                    studied / 60,
                    words.stream().mapToInt(Activity::getAnswers).sum(),
                    all.size() - words.size(),
                    XpPolicy.day(items.sum(userId, day), studied),
                    now);
        });
        total.count(Math.toIntExact(days.sumXp(userId)), now);
        achievements.award(userId, LocalDate.ofInstant(now, zone));
    }

    @Override
    @Transactional
    public void recordFocus(UUID sourceId, UUID userId, Instant startedAt, Instant endedAt) {
        var now = Instant.now();
        // In turn with the other events of the learner, as above.
        totals.insertIfAbsent(userId, now);
        totals.findLockedByUserId(userId).orElseThrow();
        if (activities.existsBySourceAndSourceId(ActivitySource.FOCUS, sourceId)) return;
        var zone = identity.timeZone(userId);
        var target = settings.findById(userId).map(GoalSetting::getTargetMinutes).orElse(null);
        ActivityPolicy.focus(startedAt, endedAt, zone)
                .forEach((day, seconds) -> {
                    activities.insertIfAbsent(
                            ActivitySource.FOCUS, sourceId, day, userId, seconds, 0, now, null);
                    if (activities.focused(userId, day) >= ActivityPolicy.FOCUS_DAY)
                        days.insertIfAbsent(userId, day, target, now);
                });
        achievements.award(userId, LocalDate.ofInstant(now, zone));
    }
}
