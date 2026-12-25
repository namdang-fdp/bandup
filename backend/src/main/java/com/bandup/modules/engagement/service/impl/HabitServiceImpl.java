package com.bandup.modules.engagement.service.impl;

import com.bandup.modules.engagement.dto.request.UpdateHabitRequest;
import com.bandup.modules.engagement.dto.response.HabitResponse;
import com.bandup.modules.engagement.entity.DailyActivity;
import com.bandup.modules.engagement.entity.GoalSetting;
import com.bandup.modules.engagement.enumType.DayStatus;
import com.bandup.modules.engagement.policy.ReminderPolicy;
import com.bandup.modules.engagement.policy.StreakPolicy;
import com.bandup.modules.engagement.policy.StreakPolicy.Streak;
import com.bandup.modules.engagement.repository.DailyActivityRepository;
import com.bandup.modules.engagement.repository.GoalSettingRepository;
import com.bandup.modules.engagement.service.HabitService;
import com.bandup.modules.identity.api.IdentityApi;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.Base64;
import java.util.List;
import java.util.UUID;
import java.util.stream.IntStream;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class HabitServiceImpl implements HabitService {
    private static final SecureRandom RANDOM = new SecureRandom();

    DailyActivityRepository days;
    GoalSettingRepository settings;
    IdentityApi identity;

    @Override
    @Transactional(readOnly = true)
    public HabitResponse get(UUID userId) {
        return read(userId, settings.findById(userId).orElse(null), Instant.now());
    }

    @Override
    @Transactional
    public HabitResponse update(UUID userId, UpdateHabitRequest request) {
        var now = Instant.now();
        var zone = identity.timeZone(userId);
        var time = LocalTime.parse(request.reminderTime());
        settings.insertIfAbsent(userId, token(), request.goalMinutes(), time, now);
        var setting = settings.findLockedByUserId(userId).orElseThrow();
        setting.setTargetMinutes(request.goalMinutes());
        setting.setReminderTime(time);
        if (request.reminderEnabled() && !setting.isReminderEnabled())
            setting.setReminderSince(now);
        setting.setReminderEnabled(request.reminderEnabled());
        setting.setNextReminderAt(
                request.reminderEnabled() ? ReminderPolicy.next(time, zone, now) : null);
        // Earlier days keep the goal they had.
        days.findLockedByUserIdAndActivityDate(userId, LocalDate.ofInstant(now, zone))
                .ifPresent(day -> day.aimAt(request.goalMinutes(), now));
        return read(userId, setting, now);
    }

    @Override
    @Transactional
    public void unsubscribe(String token) {
        settings.turnOff(token);
    }

    private HabitResponse read(UUID userId, GoalSetting setting, Instant now) {
        var zone = identity.timeZone(userId);
        var today = LocalDate.ofInstant(now, zone);
        var learned = days.days(userId, today);
        var streak = StreakPolicy.of(learned, today);
        var daily = days.findByUserIdAndActivityDate(userId, today);
        return new HabitResponse(
                setting == null ? null : setting.getTargetMinutes(),
                setting != null && setting.isReminderEnabled(),
                setting == null ? null : setting.getReminderTime().toString(),
                zone.getId(),
                today,
                daily.map(DailyActivity::getMinutes).orElse(0),
                daily.map(DailyActivity::isGoalMet).orElse(false),
                streak.current(),
                streak.longest(),
                week(learned, streak, today));
    }

    private static List<HabitResponse.Day> week(
            List<LocalDate> learned, Streak streak, LocalDate today) {
        var monday = StreakPolicy.monday(today);
        return IntStream.range(0, 7)
                .mapToObj(monday::plusDays)
                .map(day -> new HabitResponse.Day(day, status(day, learned, streak, today)))
                .toList();
    }

    private static DayStatus status(
            LocalDate day, List<LocalDate> learned, Streak streak, LocalDate today) {
        if (learned.contains(day)) return DayStatus.LEARNED;
        if (!day.isBefore(today)) return DayStatus.AHEAD;
        return streak.since() != null && day.isAfter(streak.since())
                ? DayStatus.RESTED
                : DayStatus.MISSED;
    }

    private static String token() {
        byte[] bytes = new byte[32];
        RANDOM.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }
}
