package com.bandup.modules.room.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.common.standing.LearnerStandings;
import com.bandup.infrastructure.ratelimit.RateLimit;
import com.bandup.infrastructure.ratelimit.RateLimiter;
import com.bandup.modules.billing.api.BillingApi;
import com.bandup.modules.community.api.CommunityApi;
import com.bandup.modules.identity.api.IdentityApi;
import com.bandup.modules.practice.api.PracticeApi;
import com.bandup.modules.room.dto.response.AlleyPersonResponse;
import com.bandup.modules.room.dto.response.AlleyVisitResponse;
import com.bandup.modules.room.entity.AlleyChoice;
import com.bandup.modules.room.entity.AlleyGate;
import com.bandup.modules.room.entity.Room;
import com.bandup.modules.room.entity.RoomBan;
import com.bandup.modules.room.entity.RoomMember;
import com.bandup.modules.room.enumType.AlleyTurn;
import com.bandup.modules.room.enumType.CallEnd;
import com.bandup.modules.room.enumType.RoomKind;
import com.bandup.modules.room.enumType.RoomPart;
import com.bandup.modules.room.enumType.RoomPrivacy;
import com.bandup.modules.room.enumType.RoomRole;
import com.bandup.modules.room.enumType.RoomStatus;
import com.bandup.modules.room.policy.AlleyPolicy;
import com.bandup.modules.room.policy.RoomCodePolicy;
import com.bandup.modules.room.policy.RoomSwitchPolicy;
import com.bandup.modules.room.repository.AlleyChoiceRepository;
import com.bandup.modules.room.repository.AlleyGateRepository;
import com.bandup.modules.room.repository.CallHiddenRepository;
import com.bandup.modules.room.repository.RoomBanRepository;
import com.bandup.modules.room.repository.RoomMemberRepository;
import com.bandup.modules.room.repository.RoomRepository;
import com.bandup.modules.room.service.AlleyLockService;
import com.bandup.modules.room.service.AlleyService;
import com.bandup.modules.room.service.AlleyWalkService;
import com.bandup.modules.room.service.CallExitService;
import com.bandup.modules.room.service.RoomLiveService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class AlleyServiceImpl implements AlleyService {
    private static final RateLimit ENTER_LIMIT = new RateLimit("alley-enter", 30, 1000);

    /** Only administrators read it, next to a report. */
    private static final String NAME = "Alley";

    AlleyGateRepository gates;
    RoomRepository rooms;
    RoomMemberRepository members;
    RoomBanRepository bans;
    CallExitService calls;
    RoomLiveService live;
    AlleyWalkService walks;
    AlleyLockService locks;
    AlleyChoiceRepository choices;
    CallHiddenRepository hidden;
    CommunityApi community;
    IdentityApi identity;
    LearnerStandings learners;
    BillingApi billing;
    PracticeApi practice;
    RoomSwitchPolicy switches;
    AlleyPolicy policy;
    RateLimiter limiter;

    /** By learner, the page that has them. */
    Map<UUID, UUID> visits = new ConcurrentHashMap<>();

    @Override
    @Transactional
    public AlleyVisitResponse enter(UUID actorId) {
        limiter.check(ENTER_LIMIT, actorId);
        lock();
        var now = Instant.now();
        var blocked = community.blocked(actorId);
        var inside = strolling();
        var stay = stay(inside, actorId);
        UUID roomId;
        if (stay != null && Collections.disjoint(people(inside, stay.getRoomId()), blocked)) {
            roomId = stay.getRoomId();
            stay.setLastSeenAt(now);
        } else {
            if (stay != null) end(stay, "MOVED", now);
            roomId = place(actorId, inside, blocked, now);
            members.save(new RoomMember(roomId, actorId, RoomRole.GUEST, now));
            rooms.touch(List.of(roomId), now);
            live.changed(roomId, RoomPart.PEOPLE);
        }
        var visit = UUID.randomUUID();
        visits.put(actorId, visit);
        live.tell(actorId, "alley-visit", Map.of("visitId", visit));
        return new AlleyVisitResponse(
                roomId,
                visit,
                actorId,
                policy.people(),
                switches.calling(actorId),
                locks.isLocked(actorId));
    }

    private UUID place(UUID actorId, List<RoomMember> inside, Set<UUID> blocked, Instant now) {
        var kept = bans.findRooms(actorId);
        var open =
                rooms.findOpenAlleys().stream()
                        .map(Room::getId)
                        .filter(id -> !kept.contains(id))
                        .map(id -> new AlleyPolicy.Alley(id, people(inside, id)))
                        .toList();
        return policy.choose(open, community.friends(actorId), blocked)
                .orElseGet(() -> open(now).getId());
    }

    private Room open(Instant now) {
        var room = new Room();
        room.setKind(RoomKind.ALLEY);
        // Every room has a code; nobody can look this one up.
        room.setCode(RoomCodePolicy.free(rooms::existsByCode));
        room.setName(NAME);
        room.setPrivacy(RoomPrivacy.PRIVATE);
        room.setMaxMembers(policy.people());
        room.setLastActiveAt(now);
        return rooms.saveAndFlush(room);
    }

    @Override
    @Transactional
    public void leave(UUID actorId, UUID roomId, UUID visitId) {
        if (!holds(actorId, visitId)) return;
        lock();
        var stay = stay(strolling(), actorId);
        if (stay == null || !stay.getRoomId().equals(roomId)) return;
        end(stay, "LEFT", Instant.now());
    }

    @Override
    @Transactional(readOnly = true)
    public List<AlleyPersonResponse> people(UUID actorId, UUID roomId) {
        if (!members.isActive(roomId, actorId, RoomKind.ALLEY))
            throw new ApiException(CommonError.NOT_FOUND, null);
        var blocked = community.blocked(actorId);
        var ids =
                members.findActive(roomId).stream()
                        .map(RoomMember::getUserId)
                        .filter(id -> !blocked.contains(id))
                        .toList();
        var cards = identity.learnerCards(ids);
        var nameOnly = new HashSet<>(choices.findNameOnly(ids));
        cards.values().stream().filter(card -> !card.visible()).forEach(c -> nameOnly.add(c.id()));
        var shown = ids.stream().filter(id -> !nameOnly.contains(id)).toList();
        var standings = learners.standings(shown);
        var plans = billing.plans(shown);
        // Everybody may know their own turn.
        var turns =
                practice.speakingTurns(
                        ids.stream()
                                .filter(id -> !nameOnly.contains(id) || id.equals(actorId))
                                .toList());
        var friends = community.friends(actorId);
        var muted = hidden.findHidden(actorId);
        return ids.stream()
                .filter(cards::containsKey)
                .map(id -> {
                    var standing = standings.get(id);
                    boolean less = standing == null;
                    var turn = turns.get(id);
                    return new AlleyPersonResponse(
                            id,
                            cards.get(id).displayName(),
                            id.equals(actorId),
                            less,
                            less ? null : cards.get(id).handle(),
                            less ? null : standing.streak(),
                            less ? null : standing.division(),
                            plans.get(id),
                            turn == null ? null : AlleyTurn.valueOf(turn.state()),
                            turn == null || turn.place() == 0 ? null : turn.place(),
                            friends.contains(id),
                            muted.contains(id),
                            id.equals(actorId) && cards.get(id).visible());
                })
                .toList();
    }

    @Override
    @Transactional
    public void choose(UUID actorId, boolean nameOnly) {
        lock();
        var choice = choices.findById(actorId).orElseGet(() -> new AlleyChoice(actorId));
        choice.setNameOnly(nameOnly);
        choices.save(choice);
        var stay = stay(strolling(), actorId);
        if (stay != null) live.changed(stay.getRoomId(), RoomPart.PEOPLE);
    }

    @Override
    public boolean holds(UUID userId, UUID visitId) {
        return visitId != null && visits.computeIfAbsent(userId, user -> visitId).equals(visitId);
    }

    @Override
    @Transactional
    public void lost(UUID userId, UUID roomId) {
        lock();
        // They may have come back while this waited.
        if (live.present(roomId).contains(userId)) return;
        var stay = stay(strolling(), userId);
        if (stay != null && stay.getRoomId().equals(roomId)) end(stay, "LOST", Instant.now());
    }

    @Override
    @Transactional
    public void showOut(UUID userId, UUID roomId) {
        lock();
        var stay = stay(strolling(), userId);
        if (stay == null || !stay.getRoomId().equals(roomId))
            throw new ApiException(CommonError.NOT_FOUND, null);
        bans.save(new RoomBan(roomId, userId, Instant.now()));
        end(stay, "KICKED", Instant.now());
    }

    @Override
    @Transactional
    public void leaveForGood(UUID userId) {
        lock();
        var stay = stay(strolling(), userId);
        if (stay != null) end(stay, "LEFT", Instant.now());
    }

    @Override
    @Transactional
    public void sweep(Instant now) {
        if (rooms.findOpenAlleys().isEmpty()) return;
        lock();
        var present = live.strolling();
        var gone = now.minus(policy.lost());
        var busy =
                strolling().stream()
                        .filter(member -> {
                            boolean here =
                                    present.getOrDefault(member.getRoomId(), Set.of())
                                            .contains(member.getUserId());
                            if (here) member.setLastSeenAt(now);
                            if (!member.getLastSeenAt().isBefore(gone)) return true;
                            end(member, "LOST", now);
                            return false;
                        })
                        .map(RoomMember::getRoomId)
                        .collect(Collectors.toSet());
        if (!busy.isEmpty()) rooms.touch(busy, now);
        var empty = now.minus(policy.empty());
        for (var room : rooms.findOpenAlleys())
            if (!busy.contains(room.getId()) && room.getLastActiveAt().isBefore(empty))
                room.setStatus(RoomStatus.CLOSED);
    }

    @Override
    @Transactional
    public void keep(Instant now) {
        members.forgetStrolls(now.minus(policy.staysKept()));
    }

    /** The alley counts as empty from now on if nobody else is there. */
    private void end(RoomMember stay, String reason, Instant now) {
        stay.leave(now);
        members.saveAndFlush(stay);
        rooms.touch(List.of(stay.getRoomId()), now);
        visits.remove(stay.getUserId());
        walks.leave(stay.getUserId(), stay.getRoomId());
        calls.leave(stay.getRoomId(), stay.getUserId(), CallEnd.REMOVED);
        live.remove(stay.getRoomId(), stay.getUserId(), reason);
        live.changed(stay.getRoomId(), RoomPart.PEOPLE);
    }

    private void lock() {
        gates.findLockedById(AlleyGate.ID).orElseThrow();
    }

    private List<RoomMember> strolling() {
        return members.findStrolling();
    }

    private static RoomMember stay(List<RoomMember> inside, UUID userId) {
        return inside.stream()
                .filter(member -> member.getUserId().equals(userId))
                .findFirst()
                .orElse(null);
    }

    private static Set<UUID> people(List<RoomMember> inside, UUID roomId) {
        return inside.stream()
                .filter(member -> member.getRoomId().equals(roomId))
                .map(RoomMember::getUserId)
                .collect(Collectors.toSet());
    }
}
