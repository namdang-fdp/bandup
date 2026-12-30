package com.bandup.modules.engagement.service.impl;

import com.bandup.common.standing.LearnerStandings;
import com.bandup.common.standing.Standing;
import com.bandup.modules.engagement.entity.DailyActivity;
import com.bandup.modules.engagement.entity.LeagueMember;
import com.bandup.modules.engagement.policy.StreakPolicy;
import com.bandup.modules.engagement.repository.DailyActivityRepository;
import com.bandup.modules.engagement.repository.LeagueMemberRepository;
import com.bandup.modules.identity.api.IdentityApi;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

/** Answers the study rooms, which cannot call this module. */
@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class LearnerStandingsServiceImpl implements LearnerStandings {
    DailyActivityRepository days;
    LeagueMemberRepository members;
    IdentityApi identity;

    @Override
    @Transactional(readOnly = true)
    public Map<UUID, Standing> standings(Collection<UUID> userIds) {
        var now = Instant.now();
        var studied =
                days.findByUserIdInOrderByActivityDate(userIds).stream()
                        .collect(
                                Collectors.groupingBy(
                                        DailyActivity::getUserId,
                                        Collectors.mapping(
                                                DailyActivity::getActivityDate,
                                                Collectors.toList())));
        var divisions =
                members.findAllById(userIds).stream()
                        .filter(member -> member.getJoinedAt() != null)
                        .collect(
                                Collectors.toMap(
                                        LeagueMember::getUserId,
                                        member -> member.getDivision().name()));
        return userIds.stream()
                .distinct()
                .collect(
                        Collectors.toMap(
                                Function.identity(),
                                id ->
                                        new Standing(
                                                streak(id, studied.get(id), now),
                                                divisions.get(id))));
    }

    /** As HabitService works it out for the learner's own page. */
    private int streak(UUID userId, List<LocalDate> all, Instant now) {
        if (all == null) return 0;
        var today = LocalDate.ofInstant(now, identity.timeZone(userId));
        var until = all.stream().filter(day -> !day.isAfter(today)).toList();
        return StreakPolicy.of(until, today).current();
    }
}
