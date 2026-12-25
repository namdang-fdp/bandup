package com.bandup.modules.engagement.service.impl;

import com.bandup.modules.engagement.entity.Activity;
import com.bandup.modules.engagement.entity.GoalSetting;
import com.bandup.modules.engagement.enumType.ActivitySource;
import com.bandup.modules.engagement.repository.ActivityRepository;
import com.bandup.modules.engagement.repository.DailyActivityRepository;
import com.bandup.modules.engagement.repository.GoalSettingRepository;
import com.bandup.modules.engagement.service.ActivityService;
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
    IdentityApi identity;

    @Override
    @Transactional
    public void record(ActivitySource source, UUID sourceId, UUID userId, List<Piece> pieces) {
        // Asked first, as another time zone since then would give the same source other days.
        if (activities.existsBySourceAndSourceId(source, sourceId)) return;
        var now = Instant.now();
        var zone = identity.timeZone(userId);
        var target = settings.findById(userId).map(GoalSetting::getTargetMinutes).orElse(null);
        // In the order of the days, so two events at once cannot deadlock.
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
            // Whoever holds the row sums up everything that is committed.
            var daily = days.findLockedByUserIdAndActivityDate(userId, day).orElseThrow();
            activities.insertIfAbsent(source, sourceId, day, userId, seconds, answers, now);
            var all = activities.findByUserIdAndActivityDate(userId, day);
            var words = all.stream().filter(a -> a.getSource() == ActivitySource.WORDS).toList();
            daily.count(
                    all.stream().mapToInt(Activity::getSeconds).sum() / 60,
                    words.stream().mapToInt(Activity::getAnswers).sum(),
                    all.size() - words.size(),
                    now);
        });
    }
}
