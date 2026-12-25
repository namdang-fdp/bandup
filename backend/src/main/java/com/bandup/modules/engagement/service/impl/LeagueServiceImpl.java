package com.bandup.modules.engagement.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.modules.engagement.dto.response.LeagueResponse;
import com.bandup.modules.engagement.dto.response.LeagueResponse.LastWeek;
import com.bandup.modules.engagement.dto.response.LeagueResponse.Row;
import com.bandup.modules.engagement.entity.DailyActivity;
import com.bandup.modules.engagement.entity.FriendPair;
import com.bandup.modules.engagement.entity.LeagueMember;
import com.bandup.modules.engagement.entity.LeaguePlace;
import com.bandup.modules.engagement.entity.LeagueWeek;
import com.bandup.modules.engagement.enumType.Division;
import com.bandup.modules.engagement.enumType.LeagueState;
import com.bandup.modules.engagement.exception.EngagementError;
import com.bandup.modules.engagement.mapper.LeagueMapper;
import com.bandup.modules.engagement.policy.LeaguePolicy;
import com.bandup.modules.engagement.repository.DailyActivityRepository;
import com.bandup.modules.engagement.repository.FriendPairRepository;
import com.bandup.modules.engagement.repository.LeagueMemberRepository;
import com.bandup.modules.engagement.repository.LeaguePlaceRepository;
import com.bandup.modules.engagement.repository.LeagueWeekRepository;
import com.bandup.modules.engagement.service.LeagueService;
import com.bandup.modules.identity.api.IdentityApi;
import com.bandup.modules.identity.api.dto.LearnerCard;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.util.Collection;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collector;
import java.util.stream.Collectors;
import java.util.stream.Stream;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class LeagueServiceImpl implements LeagueService {
    LeagueWeekRepository weeks;
    LeagueMemberRepository members;
    LeaguePlaceRepository places;
    FriendPairRepository pairs;
    DailyActivityRepository days;
    LeagueMapper mapper;
    IdentityApi identity;

    @Override
    @Transactional(readOnly = true)
    public LeagueResponse get(UUID actorId, Instant now) {
        return read(actorId, now);
    }

    @Override
    @Transactional
    public LeagueResponse join(UUID actorId, Instant now) {
        if (shown(List.of(actorId)).isEmpty())
            throw new ApiException(EngagementError.PAGE_HIDDEN, null);
        var week = lockOpen(now);
        members.insertIfAbsent(actorId, Division.BRONZE);
        members.findById(actorId).orElseThrow().join(now);
        findGroups(week.getMonday(), now);
        return read(actorId, now);
    }

    @Override
    @Transactional
    public LeagueResponse leave(UUID actorId, Instant now) {
        var week = lockOpen(now);
        members.findById(actorId).ifPresent(LeagueMember::leave);
        places.remove(actorId, week.getMonday());
        return read(actorId, now);
    }

    @Override
    @Transactional
    public void settle(Instant now) {
        var week = lockOpen(now);
        var current = LeaguePolicy.week(now);
        if (week.getMonday().isBefore(current)) {
            close(week.getMonday());
            week.close(now);
            // The next one cannot open before this one is written.
            weeks.flush();
            week = lockOpen(now);
        }
        findGroups(week.getMonday(), now);
    }

    @Override
    @Transactional
    public void changeFriendship(
            UUID userId, UUID otherId, boolean friends, boolean blocked, int revision) {
        pairs.insertOrRenew(userId, otherId, friends, blocked, revision);
    }

    /** Whoever comes second waits here and then sees what the first one did. */
    private LeagueWeek lockOpen(Instant now) {
        return weeks.findLockedOpen()
                .orElseGet(() -> {
                    weeks.openIfNone(LeaguePolicy.week(now));
                    return weeks.findLockedOpen().orElseThrow();
                });
    }

    private void close(LocalDate monday) {
        var all = members.findAll().stream().collect(byUser(LeagueMember::getUserId));
        var placed = places.findByMonday(monday);
        var cards = shown(placed.stream().map(LeaguePlace::getUserId).toList());
        var xp = xp(all.keySet(), monday);
        placed.stream()
                .filter(place -> cards.containsKey(place.getUserId()))
                .collect(Collectors.groupingBy(LeaguePlace::getGroupNo))
                .values()
                .forEach(group -> {
                    if (group.size() < LeaguePolicy.GROUP_MIN) return;
                    var scores = group.stream().map(place -> xpOf(xp, place.getUserId())).toList();
                    for (var place : group) {
                        var member = all.get(place.getUserId());
                        int score = xpOf(xp, place.getUserId());
                        var outcome = LeaguePolicy.outcome(score, member.getDivision(), scores);
                        place.finish(score, LeaguePolicy.rank(score, scores), outcome);
                        member.move(outcome);
                    }
                });
        // Someone who studied nothing for a whole week would only fill a group.
        all.values().stream()
                .filter(member -> member.getJoinedAt() != null)
                .filter(member -> !member.getJoinedAt().isAfter(LeaguePolicy.start(monday)))
                .filter(member -> xpOf(xp, member.getUserId()) == 0)
                .forEach(LeagueMember::leave);
    }

    /** Opens the groups of the week once there are enough learners; later ones fill them up. */
    private void findGroups(LocalDate monday, Instant now) {
        // Too late for this week, the next one is about to open.
        if (!now.isBefore(LeaguePolicy.end(monday))) return;
        var placed = places.findByMonday(monday);
        var have = placed.stream().map(LeaguePlace::getUserId).collect(Collectors.toSet());
        var without =
                members.findByJoinedAtIsNotNull().stream()
                        .filter(member -> !have.contains(member.getUserId()))
                        .toList();
        if (without.isEmpty()) return;
        var cards = shown(without.stream().map(LeagueMember::getUserId).toList());
        var order =
                Comparator.comparing(LeagueMember::getJoinedAt)
                        .thenComparing(LeagueMember::getUserId);
        if (!placed.isEmpty()) {
            var sizes =
                    placed.stream()
                            .collect(
                                    Collectors.groupingBy(
                                            LeaguePlace::getGroupNo,
                                            TreeMap::new,
                                            Collectors.summingInt(place -> 1)));
            without.stream()
                    .filter(member -> cards.containsKey(member.getUserId()))
                    .sorted(order)
                    .forEach(member -> {
                        var smallest =
                                sizes.entrySet().stream()
                                        .min(Map.Entry.comparingByValue())
                                        .orElseThrow();
                        if (smallest.getValue() >= LeaguePolicy.GROUP_MAX) return;
                        places.add(member.getUserId(), monday, smallest.getKey());
                        sizes.merge(smallest.getKey(), 1, Integer::sum);
                    });
            return;
        }
        if (cards.size() < LeaguePolicy.GROUP_MIN) return;
        var before = xp(cards.keySet(), monday.minusWeeks(1));
        var sorted =
                without.stream()
                        .filter(member -> cards.containsKey(member.getUserId()))
                        .sorted(
                                Comparator.comparing(LeagueMember::getDivision)
                                        .thenComparing(member -> xpOf(before, member.getUserId()))
                                        .reversed()
                                        .thenComparing(order))
                        .toList();
        for (int i = 0; i < sorted.size(); i++)
            places.add(sorted.get(i).getUserId(), monday, LeaguePolicy.group(i, sorted.size()));
    }

    private LeagueResponse read(UUID actorId, Instant now) {
        var monday =
                weeks.findByClosedAtIsNull()
                        .map(LeagueWeek::getMonday)
                        .orElseGet(() -> LeaguePolicy.week(now));
        var endsAt = LeaguePolicy.end(monday);
        boolean settling = !now.isBefore(endsAt);
        if (shown(List.of(actorId)).isEmpty())
            return new LeagueResponse(
                    LeagueState.HIDDEN, null, null, endsAt, settling, List.of(), null, List.of());

        var live = pairs.findLive(actorId);
        var member = members.findById(actorId).orElse(null);
        List<Row> board = List.of();
        Integer missing = null;
        LeagueState state;
        if (member == null || member.getJoinedAt() == null) state = LeagueState.OUT;
        else {
            var group =
                    places.findByUserIdAndMonday(actorId, monday)
                            .map(place -> places.findByMondayAndGroupNo(monday, place.getGroupNo()))
                            .orElse(List.of());
            // Without groups, everyone who takes part counts towards the first one.
            var counted =
                    !group.isEmpty()
                            ? group.stream().map(LeaguePlace::getUserId).toList()
                            : places.existsByMonday(monday)
                                    ? null
                                    : members.findByJoinedAtIsNotNull().stream()
                                            .map(LeagueMember::getUserId)
                                            .toList();
            var cards = counted == null ? null : shown(counted);
            if (cards != null && cards.size() < LeaguePolicy.GROUP_MIN) {
                state = LeagueState.WAITING;
                missing = LeaguePolicy.GROUP_MIN - cards.size();
            } else if (group.isEmpty()) state = LeagueState.PLACING;
            else {
                state = LeagueState.OPEN;
                board = board(actorId, cards, live, xp(cards.keySet(), monday));
            }
        }
        return new LeagueResponse(
                state,
                member == null ? null : member.getDivision(),
                missing,
                endsAt,
                settling,
                board,
                places.findByUserIdAndMonday(actorId, monday.minusWeeks(1))
                        .filter(place -> place.getRank() != null)
                        .map(place ->
                                new LastWeek(place.getRank(), place.getXp(), place.getOutcome()))
                        .orElse(null),
                friends(actorId, live, now));
    }

    private List<Row> board(
            UUID actorId,
            Map<UUID, LearnerCard> cards,
            List<FriendPair> live,
            Map<UUID, Integer> xp) {
        var blocked =
                live.stream()
                        .filter(FriendPair::isBlocked)
                        .map(pair -> pair.other(actorId))
                        .collect(Collectors.toSet());
        // Who moves is the same for everyone, but a gap between two ranks would tell of a block.
        var scores = cards.keySet().stream().map(id -> xpOf(xp, id)).toList();
        var seen = cards.keySet().stream().filter(id -> !blocked.contains(id)).toList();
        var divisions =
                members.findAllById(seen).stream()
                        .collect(
                                Collectors.toMap(
                                        LeagueMember::getUserId, LeagueMember::getDivision));
        return rows(actorId, seen.stream().map(cards::get).toList(), xp, divisions, scores);
    }

    private List<Row> friends(UUID actorId, List<FriendPair> live, Instant now) {
        var ids =
                Stream.concat(
                                Stream.of(actorId),
                                live.stream()
                                        .filter(FriendPair::isFriends)
                                        .map(pair -> pair.other(actorId)))
                        .toList();
        var xp = xp(ids, LeaguePolicy.calendarWeek(now));
        return rows(actorId, shown(ids).values(), xp, Map.of(), List.of());
    }

    /** Best first. Without divisions nobody moves. */
    private List<Row> rows(
            UUID actorId,
            Collection<LearnerCard> cards,
            Map<UUID, Integer> xp,
            Map<UUID, Division> divisions,
            List<Integer> scores) {
        var seen = cards.stream().map(card -> xpOf(xp, card.id())).toList();
        return cards.stream()
                .map(card -> {
                    int score = xpOf(xp, card.id());
                    var division = divisions.get(card.id());
                    return mapper.toRow(
                            card,
                            card.id().equals(actorId),
                            LeaguePolicy.rank(score, seen),
                            score,
                            division,
                            division == null
                                    ? null
                                    : LeaguePolicy.outcome(score, division, scores));
                })
                .sorted(
                        Comparator.comparing(Row::rank)
                                .thenComparing(Row::displayName)
                                .thenComparing(Row::id))
                .toList();
    }

    private Map<UUID, LearnerCard> shown(Collection<UUID> ids) {
        return identity.learnerCards(ids).values().stream()
                .filter(LearnerCard::visible)
                .collect(byUser(LearnerCard::id));
    }

    /** By each learner's own days, so it is the same number as on their page of achievements. */
    private Map<UUID, Integer> xp(Collection<UUID> ids, LocalDate monday) {
        return days.findByUserIdInAndActivityDateBetween(ids, monday, monday.plusDays(6)).stream()
                .collect(
                        Collectors.groupingBy(
                                DailyActivity::getUserId,
                                Collectors.summingInt(DailyActivity::getXp)));
    }

    private static int xpOf(Map<UUID, Integer> xp, UUID id) {
        return xp.getOrDefault(id, 0);
    }

    private static <T> Collector<T, ?, Map<UUID, T>> byUser(Function<T, UUID> id) {
        return Collectors.toMap(id, Function.identity());
    }
}
