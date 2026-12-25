package com.bandup.modules.engagement.service.impl;

import com.bandup.infrastructure.auth.BetterAuthAdapter;
import com.bandup.infrastructure.auth.BetterAuthAdapter.ReminderMail;
import com.bandup.modules.engagement.entity.DailyActivity;
import com.bandup.modules.engagement.entity.GoalSetting;
import com.bandup.modules.engagement.entity.Reminder;
import com.bandup.modules.engagement.enumType.ReminderKind;
import com.bandup.modules.engagement.enumType.ReminderStatus;
import com.bandup.modules.engagement.policy.ReminderPolicy;
import com.bandup.modules.engagement.policy.StreakPolicy;
import com.bandup.modules.engagement.repository.DailyActivityRepository;
import com.bandup.modules.engagement.repository.GoalSettingRepository;
import com.bandup.modules.engagement.repository.ReminderRepository;
import com.bandup.modules.engagement.service.ReminderService;
import com.bandup.modules.identity.api.IdentityApi;

import lombok.extern.slf4j.Slf4j;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.UUID;

@Service
@Slf4j
public class ReminderServiceImpl implements ReminderService {
    private final GoalSettingRepository settings;
    private final DailyActivityRepository days;
    private final ReminderRepository reminders;
    private final IdentityApi identity;
    private final BetterAuthAdapter auth;
    private final TransactionTemplate transaction;
    private final int perDay;

    ReminderServiceImpl(
            GoalSettingRepository settings,
            DailyActivityRepository days,
            ReminderRepository reminders,
            IdentityApi identity,
            BetterAuthAdapter auth,
            TransactionTemplate transaction,
            @Value("${bandup.reminders.per-day}") int perDay) {
        this.settings = settings;
        this.days = days;
        this.reminders = reminders;
        this.identity = identity;
        this.auth = auth;
        this.transaction = transaction;
        this.perDay = perDay;
    }

    @Override
    public void prepare(Instant now) {
        for (var userId : settings.findDue(now)) {
            try {
                transaction.executeWithoutResult(status -> prepare(userId, now));
            } catch (RuntimeException e) {
                // One learner's trouble must not keep the others waiting.
                log.error("Reminder of user {} was not made", userId, e);
            }
        }
    }

    private void prepare(UUID userId, Instant now) {
        var setting = settings.findLockedByUserId(userId).orElseThrow();
        if (!setting.isReminderEnabled() || setting.getNextReminderAt().isAfter(now)) return;
        var zone = identity.timeZone(userId);
        var today = LocalDate.ofInstant(now, zone);
        setting.setNextReminderAt(ReminderPolicy.next(setting.getReminderTime(), zone, now));
        // Not nextReminderAt: the learner may have moved to another zone since it was set.
        var due = today.atTime(setting.getReminderTime()).atZone(zone).toInstant();
        if (!ReminderPolicy.inTime(due, today, zone, now)
                || reminders.existsByUserIdAndReminderDate(userId, today)) return;

        var learned = days.days(userId, today);
        var streak = StreakPolicy.of(learned, today);
        var daily = days.findByUserIdAndActivityDate(userId, today);
        var lastDay = LocalDate.ofInstant(setting.getReminderSince(), zone);
        if (!learned.isEmpty() && learned.getLast().isAfter(lastDay)) lastDay = learned.getLast();
        var kind =
                ReminderPolicy.kind(
                        streak,
                        daily.isPresent(),
                        daily.map(DailyActivity::isGoalMet).orElse(false),
                        lastDay,
                        today);
        if (kind == null) return;
        var reminder = new Reminder();
        reminder.setUserId(userId);
        reminder.setReminderDate(today);
        reminder.setKind(kind);
        reminder.setStreak(streak.current());
        reminder.setMinutes(daily.map(DailyActivity::getMinutes).orElse(0));
        reminder.setTargetMinutes(setting.getTargetMinutes());
        reminder.setScheduledFor(due);
        reminders.save(reminder);
    }

    // No transaction is open while the auth service sends. JobRunr may start two runs together.
    // A lock in memory is enough to send once, as only one backend runs (ADR-010).
    @Override
    public synchronized void send(Instant now) {
        for (var reminder : reminders.findByStatusOrderByScheduledFor(ReminderStatus.SCHEDULED)) {
            try {
                var end = send(reminder, now);
                reminders.end(reminder.getId(), end, end == ReminderStatus.SENT ? now : null);
            } catch (RuntimeException e) {
                // It may have gone out all the same; the mail service knows its id by then.
                log.warn("Reminder {} waits for the next run: {}", reminder.getId(), e.toString());
            }
        }
    }

    private ReminderStatus send(Reminder reminder, Instant now) {
        var userId = reminder.getUserId();
        var day = reminder.getReminderDate();
        if (!ReminderPolicy.inTime(reminder.getScheduledFor(), day, identity.timeZone(userId), now))
            return ReminderStatus.FAILED;
        var setting = settings.findById(userId).filter(GoalSetting::isReminderEnabled);
        var daily = days.findByUserIdAndActivityDate(userId, day);
        boolean studiedSince = reminder.getKind() != ReminderKind.GOAL_UNMET && daily.isPresent();
        if (setting.isEmpty() || studiedSince || daily.map(DailyActivity::isGoalMet).orElse(false))
            return ReminderStatus.SKIPPED;
        // The mail service counts its days in UTC.
        if (reminders.countBySentAtGreaterThanEqual(now.truncatedTo(ChronoUnit.DAYS)) >= perDay) {
            log.warn("Reminder {} skipped: {} were sent today", reminder.getId(), perDay);
            return ReminderStatus.SKIPPED;
        }
        var recipient = identity.mailRecipient(userId).orElse(null);
        if (recipient == null) return ReminderStatus.SKIPPED;
        boolean sent =
                auth.remind(
                        new ReminderMail(
                                reminder.getId(),
                                recipient.authUserId(),
                                recipient.displayName(),
                                recipient.locale(),
                                reminder.getKind().name(),
                                reminder.getStreak(),
                                reminder.getMinutes(),
                                reminder.getTargetMinutes(),
                                setting.get().getReminderTime().toString(),
                                setting.get().getUnsubscribeToken()));
        return sent ? ReminderStatus.SENT : ReminderStatus.SKIPPED;
    }
}
