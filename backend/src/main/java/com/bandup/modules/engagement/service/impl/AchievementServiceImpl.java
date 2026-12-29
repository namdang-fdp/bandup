package com.bandup.modules.engagement.service.impl;

import com.bandup.modules.engagement.dto.response.AchievementsResponse;
import com.bandup.modules.engagement.dto.response.AchievementsResponse.BadgeProgress;
import com.bandup.modules.engagement.dto.response.AchievementsResponse.Best;
import com.bandup.modules.engagement.dto.response.AchievementsResponse.Records;
import com.bandup.modules.engagement.dto.response.AchievementsResponse.SpeakingGoal;
import com.bandup.modules.engagement.dto.response.AchievementsResponse.XpRules;
import com.bandup.modules.engagement.entity.LearnerBadge;
import com.bandup.modules.engagement.entity.XpTotal;
import com.bandup.modules.engagement.enumType.ActivitySource;
import com.bandup.modules.engagement.enumType.Badge;
import com.bandup.modules.engagement.enumType.BadgeKind;
import com.bandup.modules.engagement.policy.RewardPolicy;
import com.bandup.modules.engagement.policy.StreakPolicy;
import com.bandup.modules.engagement.policy.XpPolicy;
import com.bandup.modules.engagement.repository.DailyActivityRepository;
import com.bandup.modules.engagement.repository.LearnerBadgeRepository;
import com.bandup.modules.engagement.repository.XpItemRepository;
import com.bandup.modules.engagement.repository.XpTotalRepository;
import com.bandup.modules.engagement.service.AchievementService;
import com.bandup.modules.engagement.service.RewardService;
import com.bandup.modules.identity.api.IdentityApi;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class AchievementServiceImpl implements AchievementService {
    DailyActivityRepository days;
    XpItemRepository items;
    XpTotalRepository totals;
    LearnerBadgeRepository badges;
    RewardService rewards;
    IdentityApi identity;

    @Override
    @Transactional(readOnly = true)
    public AchievementsResponse get(UUID userId) {
        var today = LocalDate.ofInstant(Instant.now(), identity.timeZone(userId));
        var all = days.findByUserIdOrderByActivityDate(userId);
        var xpByDay = new TreeMap<LocalDate, Integer>();
        var xpByWeek = new TreeMap<LocalDate, Integer>();
        var minutesByDay = new TreeMap<LocalDate, Integer>();
        for (var day : all) {
            xpByDay.put(day.getActivityDate(), day.getXp());
            xpByWeek.merge(StreakPolicy.monday(day.getActivityDate()), day.getXp(), Integer::sum);
            minutesByDay.put(day.getActivityDate(), day.getMinutes());
        }
        var streak = StreakPolicy.of(days.days(userId, today), today);
        // A longer streak that broke is no part of the way to the next badge.
        var reached = reached(userId, streak.current());
        var earned = earned(userId);
        return new AchievementsResponse(
                xpByDay.getOrDefault(today, 0),
                xpByWeek.getOrDefault(StreakPolicy.monday(today), 0),
                reached.get(BadgeKind.XP),
                new XpRules(
                        XpPolicy.DAY_MAX,
                        XpPolicy.MINUTE_MAX,
                        XpPolicy.WORD,
                        XpPolicy.SENTENCE,
                        XpPolicy.QUESTION,
                        XpPolicy.ESSAY),
                new Records(
                        best(xpByDay),
                        best(xpByWeek),
                        best(minutesByDay),
                        streak.longest() == 0 ? null : streak.longest()),
                badges(earned, reached),
                rewards.next(userId, streak, earned, reached)
                        .map(goal -> new SpeakingGoal(goal.kind(), goal.progress(), goal.target()))
                        .orElse(null));
    }

    @Override
    @Transactional
    public void award(UUID userId, LocalDate today) {
        var earned = earned(userId);
        var streak = StreakPolicy.of(days.days(userId, today), today);
        var reached = reached(userId, streak.longest());
        for (var badge : Badge.values())
            if (!earned.containsKey(badge) && reached.get(badge.getKind()) >= badge.getTarget())
                badges.insertIfAbsent(userId, badge, today);
        // Last: the bulk updates of billing may clear what is not flushed.
        rewards.reward(userId, streak, earned(userId));
    }

    @Override
    @Transactional
    public void catchUp(UUID userId) {
        // In turn with whatever the learner studies now. Without a total there is nothing yet.
        if (totals.findLockedByUserId(userId).isEmpty()) return;
        award(userId, LocalDate.ofInstant(Instant.now(), identity.timeZone(userId)));
    }

    private static List<BadgeProgress> badges(
            Map<Badge, LocalDate> earned, Map<BadgeKind, Integer> reached) {
        return Arrays.stream(Badge.values())
                .map(badge ->
                        new BadgeProgress(
                                badge,
                                badge.getKind(),
                                badge.getTarget(),
                                Math.min(reached.get(badge.getKind()), badge.getTarget()),
                                earned.get(badge),
                                RewardPolicy.givesTrial(badge)))
                .toList();
    }

    private Map<Badge, LocalDate> earned(UUID userId) {
        return badges.findByUserId(userId).stream()
                .collect(Collectors.toMap(LearnerBadge::getCode, LearnerBadge::getEarnedOn));
    }

    private Map<BadgeKind, Integer> reached(UUID userId, int streak) {
        return Map.of(
                BadgeKind.STREAK,
                streak,
                BadgeKind.WORDS,
                items.practised(userId, ActivitySource.WORDS),
                BadgeKind.TESTS,
                items.practised(userId, ActivitySource.ATTEMPT),
                BadgeKind.SENTENCES,
                items.practised(userId, ActivitySource.SENTENCE),
                BadgeKind.XP,
                totals.findById(userId).map(XpTotal::getXp).orElse(0));
    }

    /** The first of the highest; null while everything is zero. */
    private static Best best(TreeMap<LocalDate, Integer> values) {
        Best best = null;
        for (var one : values.entrySet())
            if (one.getValue() > (best == null ? 0 : best.value()))
                best = new Best(one.getValue(), one.getKey());
        return best;
    }
}
