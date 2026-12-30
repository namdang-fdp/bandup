package com.bandup.modules.room.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.infrastructure.ratelimit.RateLimit;
import com.bandup.infrastructure.ratelimit.RateLimiter;
import com.bandup.modules.community.api.CommunityApi;
import com.bandup.modules.identity.api.IdentityApi;
import com.bandup.modules.room.dto.request.ListRoomsRequest;
import com.bandup.modules.room.dto.request.SaveRoomRequest;
import com.bandup.modules.room.dto.response.RoomCardResponse;
import com.bandup.modules.room.dto.response.RoomFeaturesResponse;
import com.bandup.modules.room.dto.response.RoomGuestResponse;
import com.bandup.modules.room.dto.response.RoomPersonResponse;
import com.bandup.modules.room.dto.response.RoomResponse;
import com.bandup.modules.room.entity.Room;
import com.bandup.modules.room.entity.RoomBan;
import com.bandup.modules.room.entity.RoomInvite;
import com.bandup.modules.room.entity.RoomMember;
import com.bandup.modules.room.entity.RoomNextPlan;
import com.bandup.modules.room.entity.RoomSeats;
import com.bandup.modules.room.entity.StudyTimer;
import com.bandup.modules.room.enumType.CallEnd;
import com.bandup.modules.room.enumType.RoomKind;
import com.bandup.modules.room.enumType.RoomPart;
import com.bandup.modules.room.enumType.RoomPrivacy;
import com.bandup.modules.room.enumType.RoomRole;
import com.bandup.modules.room.enumType.RoomStatus;
import com.bandup.modules.room.event.RoomInvitedEvent;
import com.bandup.modules.room.exception.RoomError;
import com.bandup.modules.room.mapper.RoomMapper;
import com.bandup.modules.room.policy.RoomCodePolicy;
import com.bandup.modules.room.policy.RoomPolicy;
import com.bandup.modules.room.policy.RoomSearchPolicy;
import com.bandup.modules.room.policy.RoomSwitchPolicy;
import com.bandup.modules.room.repository.PlanReminderRepository;
import com.bandup.modules.room.repository.RoomBanRepository;
import com.bandup.modules.room.repository.RoomInviteRepository;
import com.bandup.modules.room.repository.RoomMemberRepository;
import com.bandup.modules.room.repository.RoomRepository;
import com.bandup.modules.room.repository.StudyPlanRepository;
import com.bandup.modules.room.repository.StudyTaskRepository;
import com.bandup.modules.room.repository.StudyTimerRepository;
import com.bandup.modules.room.service.CallExitService;
import com.bandup.modules.room.service.FocusService;
import com.bandup.modules.room.service.MessageService;
import com.bandup.modules.room.service.RoomAccessService;
import com.bandup.modules.room.service.RoomLiveService;
import com.bandup.modules.room.service.RoomService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.Limit;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class RoomServiceImpl implements RoomService {
    private static final RateLimit CREATE_LIMIT = new RateLimit("room-create", 5, 20);

    /** Also what stops guessing codes. */
    private static final RateLimit CODE_LIMIT = new RateLimit("room-code", 20, 200);

    private static final RateLimit JOIN_LIMIT = new RateLimit("room-join", 20, 200);
    private static final RateLimit INVITE_LIMIT = new RateLimit("room-invite", 20, 100);
    private static final int PAGE_SIZE = 20;
    private static final int OPEN_INVITES = 50;
    private static final Limit CLOSED_AT_ONCE = Limit.of(100);

    RoomRepository rooms;
    RoomMemberRepository members;
    RoomBanRepository bans;
    RoomInviteRepository invites;
    StudyTimerRepository timers;
    StudyTaskRepository tasks;
    StudyPlanRepository plans;
    PlanReminderRepository reminders;
    RoomAccessService access;
    FocusService focus;
    MessageService messages;
    RoomLiveService live;
    CallExitService calls;
    RoomPolicy policy;
    RoomSwitchPolicy switches;
    RoomMapper mapper;
    CommunityApi community;
    IdentityApi identity;
    RateLimiter limiter;
    ApplicationEventPublisher events;

    @Override
    @Transactional(readOnly = true)
    public RoomFeaturesResponse features(UUID actorId) {
        boolean open = switches.open(actorId);
        return new RoomFeaturesResponse(
                open,
                switches.calling(actorId),
                switches.alley(actorId),
                open && reminders.isDue(actorId, Instant.now().plus(Duration.ofDays(1))));
    }

    @Override
    @Transactional(readOnly = true)
    public Page<RoomCardResponse> list(UUID actorId, ListRoomsRequest request) {
        return switch (request.view()) {
            case MINE ->
                    new PageImpl<>(
                            cards(rooms.findJoined(actorId), true, messages.unread(actorId)));
            case INVITED ->
                    new PageImpl<>(
                            cards(
                                    rooms.findInvited(actorId, Instant.now(), hidden(actorId)),
                                    false,
                                    Map.of()));
            case DISCOVER -> {
                // Neither list may be empty in the query, and nobody is a friend of themselves.
                var friends = new HashSet<>(community.friends(actorId));
                friends.add(actorId);
                var found =
                        rooms.discover(
                                actorId,
                                friends,
                                hidden(actorId),
                                RoomSearchPolicy.pattern(request.q()),
                                PageRequest.of(request.page(), PAGE_SIZE));
                yield new PageImpl<>(
                        cards(found.getContent(), false, Map.of()),
                        found.getPageable(),
                        found.getTotalElements());
            }
        };
    }

    @Override
    @Transactional
    public RoomResponse create(UUID actorId, SaveRoomRequest request) {
        if (rooms.countByHostIdAndStatus(actorId, RoomStatus.OPEN) >= policy.hosted())
            throw new ApiException(RoomError.TOO_MANY_ROOMS, Map.of("limit", policy.hosted()));
        requireFewRooms(actorId);
        limiter.check(CREATE_LIMIT, actorId);
        var now = Instant.now();
        var room = new Room();
        room.setCode(RoomCodePolicy.free(rooms::existsByCode));
        room.setHostId(actorId);
        room.setLastActiveAt(now);
        write(room, request);
        rooms.save(room);
        members.save(new RoomMember(room.getId(), actorId, RoomRole.HOST, now));
        timers.save(StudyTimer.ofRoom(room.getId()));
        return mapper.toResponse(room, true);
    }

    @Override
    @Transactional(readOnly = true)
    public RoomResponse get(UUID actorId, UUID roomId) {
        var room = access.joined(actorId, roomId);
        return mapper.toResponse(room, room.getHostId().equals(actorId));
    }

    @Override
    @Transactional
    public RoomResponse update(UUID actorId, UUID roomId, SaveRoomRequest request) {
        var room = access.hosted(actorId, roomId);
        if (members.findActive(roomId).size() > request.maxMembers())
            throw new ApiException(RoomError.TOO_FEW_SEATS, null);
        write(room, request);
        live.changed(roomId, RoomPart.ROOM);
        return mapper.toResponse(room, true);
    }

    @Override
    @Transactional
    public void close(UUID actorId, UUID roomId) {
        close(access.hosted(actorId, roomId), "CLOSED");
    }

    @Override
    @Transactional(readOnly = true)
    public RoomCardResponse preview(UUID actorId, String code) {
        limiter.check(CODE_LIMIT, actorId);
        var room =
                rooms.findByCodeAndStatusAndKind(
                                RoomCodePolicy.clean(code), RoomStatus.OPEN, RoomKind.STUDY)
                        .filter(found -> !hidden(actorId).contains(found.getHostId()))
                        .orElseThrow(RoomServiceImpl::notFound);
        return cards(List.of(room), members.findActive(room.getId(), actorId).isPresent(), Map.of())
                .getFirst();
    }

    @Override
    @Transactional
    public RoomResponse join(UUID actorId, UUID roomId, String code) {
        limiter.check(JOIN_LIMIT, actorId);
        var room =
                rooms.findLockedById(roomId)
                        .filter(Room::isOpen)
                        .filter(Room::isStudy)
                        .orElseThrow(RoomServiceImpl::notFound);
        if (members.findActive(roomId, actorId).isPresent())
            return mapper.toResponse(room, room.getHostId().equals(actorId));
        requireDoorOpen(actorId, room, code);
        requireFewRooms(actorId);
        var now = Instant.now();
        var inside = members.findActive(roomId);
        if (inside.size() >= room.getMaxMembers()) giveSeatAway(room, inside, now);
        members.save(new RoomMember(roomId, actorId, RoomRole.GUEST, now));
        invites.findById(new RoomInvite.Key(roomId, actorId)).ifPresent(invites::delete);
        room.setLastActiveAt(now);
        live.changed(roomId, RoomPart.PEOPLE);
        return mapper.toResponse(room, false);
    }

    /** Says why only to those who may know that the room exists. */
    private void requireDoorOpen(UUID actorId, Room room, String code) {
        if (hidden(actorId).contains(room.getHostId())) throw notFound();
        boolean knowsCode = code != null && RoomCodePolicy.clean(code).equals(room.getCode());
        boolean open =
                invites.existsByRoomIdAndUserIdAndExpiresAtAfter(
                                room.getId(), actorId, Instant.now())
                        || switch (room.getPrivacy()) {
                            case PUBLIC -> true;
                            case PRIVATE -> knowsCode;
                            case FRIENDS -> community.friends(actorId).contains(room.getHostId());
                        };
        if (!open && !knowsCode) throw notFound();
        if (!open) throw new ApiException(RoomError.ROOM_FRIENDS_ONLY, null);
        if (bans.existsById(new RoomBan.Key(room.getId(), actorId)))
            throw new ApiException(RoomError.ROOM_BANNED, null);
    }

    /** Only in public rooms, where otherwise nobody new could ever get in. */
    private void giveSeatAway(Room room, List<RoomMember> inside, Instant now) {
        var present = live.present(room.getId());
        var longestAway =
                inside.stream()
                        .filter(member -> room.getPrivacy() == RoomPrivacy.PUBLIC)
                        .filter(member -> !member.isHost() && !present.contains(member.getUserId()))
                        .filter(member ->
                                member.getLastSeenAt().isBefore(now.minus(policy.seatKept())))
                        .min(Comparator.comparing(RoomMember::getLastSeenAt))
                        .orElseThrow(() -> new ApiException(RoomError.ROOM_FULL, null));
        end(longestAway, "SEAT_GIVEN", now);
    }

    @Override
    @Transactional
    public RoomResponse changeCode(UUID actorId, UUID roomId) {
        var room = access.hosted(actorId, roomId);
        room.setCode(RoomCodePolicy.free(rooms::existsByCode));
        live.changed(roomId, RoomPart.ROOM);
        return mapper.toResponse(room, true);
    }

    @Override
    @Transactional
    public RoomResponse transfer(UUID actorId, UUID roomId, UUID userId) {
        var room = access.hosted(actorId, roomId);
        var next = members.findActive(roomId, userId).orElseThrow(RoomServiceImpl::notFound);
        if (!userId.equals(actorId)) {
            members.findActive(roomId, actorId).orElseThrow().setRole(RoomRole.GUEST);
            appoint(room, next);
        }
        return mapper.toResponse(room, room.getHostId().equals(actorId));
    }

    @Override
    @Transactional(readOnly = true)
    public List<RoomPersonResponse> people(UUID actorId, UUID roomId) {
        access.joined(actorId, roomId);
        var hidden = community.blocked(actorId);
        var present = live.present(roomId);
        var inside =
                members.findActive(roomId).stream()
                        .filter(member -> !hidden.contains(member.getUserId()))
                        .toList();
        var cards = identity.learnerCards(inside.stream().map(RoomMember::getUserId).toList());
        return inside.stream()
                .filter(member -> cards.containsKey(member.getUserId()))
                .sorted(
                        Comparator.comparing((RoomMember member) ->
                                        !present.contains(member.getUserId()))
                                .thenComparing(member -> !member.isHost()))
                .map(member -> {
                    UUID id = member.getUserId();
                    boolean here = present.contains(id);
                    return mapper.toPerson(
                            cards.get(id),
                            member.getRole(),
                            here,
                            here ? live.activity(id) : null,
                            id.equals(actorId));
                })
                .toList();
    }

    @Override
    @Transactional
    public void remove(UUID actorId, UUID roomId, UUID userId, boolean ban) {
        var now = Instant.now();
        if (userId.equals(actorId)) {
            var room = access.joinedLocked(actorId, roomId);
            end(members.findActive(roomId, actorId).orElseThrow(), "LEFT", now);
            if (room.getHostId().equals(actorId)) replaceHost(room);
            return;
        }
        access.hosted(actorId, roomId);
        // Somebody who left a moment ago can still be kept out.
        if (members.firstJoined(roomId, userId) == null) throw notFound();
        if (ban) {
            var key = new RoomBan.Key(roomId, userId);
            if (!bans.existsById(key)) bans.save(new RoomBan(roomId, userId, now));
            invites.findById(new RoomInvite.Key(roomId, userId)).ifPresent(invites::delete);
        }
        members.findActive(roomId, userId)
                .ifPresent(member -> end(member, ban ? "BANNED" : "KICKED", now));
    }

    /** Somebody who is here goes before somebody who is not, and the oldest member goes first. */
    private void replaceHost(Room room) {
        var present = live.present(room.getId());
        members.findActive(room.getId()).stream()
                .min(
                        Comparator.comparing((RoomMember member) ->
                                        !present.contains(member.getUserId()))
                                .thenComparing(RoomMember::getJoinedAt))
                .ifPresentOrElse(next -> appoint(room, next), () -> close(room, "CLOSED"));
    }

    private void appoint(Room room, RoomMember next) {
        next.setRole(RoomRole.HOST);
        room.setHostId(next.getUserId());
        live.changed(room.getId(), RoomPart.ROOM);
        live.changed(room.getId(), RoomPart.PEOPLE);
    }

    private void end(RoomMember member, String reason, Instant now) {
        member.leave(now);
        members.saveAndFlush(member);
        focus.leave(member.getUserId(), member.getRoomId(), now);
        tasks.hide(member.getRoomId(), member.getUserId());
        calls.leave(member.getRoomId(), member.getUserId(), CallEnd.REMOVED);
        live.remove(member.getRoomId(), member.getUserId(), reason);
        live.changed(member.getRoomId(), RoomPart.PEOPLE);
    }

    @Override
    @Transactional
    public void moderate(UUID roomId) {
        close(
                rooms.findLockedById(roomId)
                        .filter(Room::isOpen)
                        .filter(Room::isStudy)
                        .orElseThrow(RoomServiceImpl::notFound),
                "MODERATED");
    }

    private void close(Room room, String reason) {
        var now = Instant.now();
        timers.findLockedByRoomId(room.getId())
                .ifPresent(timer -> focus.follow(timer, timer.reset(now)));
        calls.leaveAll(room.getId(), CallEnd.REMOVED);
        members.findActive(room.getId())
                .forEach(member -> live.remove(room.getId(), member.getUserId(), reason));
        members.endAll(room.getId(), now);
        plans.deleteOfRoom(room.getId());
        room.setStatus(RoomStatus.CLOSED);
        rooms.save(room);
    }

    @Override
    @Transactional
    public List<RoomGuestResponse> bans(UUID actorId, UUID roomId) {
        access.hosted(actorId, roomId);
        return guests(
                bans.findByRoomIdOrderByCreatedAtDesc(roomId).stream()
                        .map(RoomBan::getUserId)
                        .toList());
    }

    @Override
    @Transactional
    public void liftBan(UUID actorId, UUID roomId, UUID userId) {
        access.hosted(actorId, roomId);
        bans.findById(new RoomBan.Key(roomId, userId)).ifPresent(bans::delete);
    }

    @Override
    @Transactional(readOnly = true)
    public List<RoomGuestResponse> invited(UUID actorId, UUID roomId) {
        access.joined(actorId, roomId);
        return guests(invites.findInvited(roomId, Instant.now()));
    }

    @Override
    @Transactional
    public void invite(UUID actorId, UUID roomId, UUID userId) {
        var room = access.joinedLocked(actorId, roomId);
        if (!community.friends(actorId).contains(userId))
            throw new ApiException(RoomError.NOT_A_FRIEND, null);
        if (members.findActive(roomId, userId).isPresent()) return;
        // Telling why would tell the inviter whom the host has blocked.
        if (hidden(userId).contains(room.getHostId())
                || bans.existsById(new RoomBan.Key(roomId, userId)))
            throw new ApiException(RoomError.ROOM_BANNED, null);
        var now = Instant.now();
        if (invites.countByRoomIdAndExpiresAtAfter(roomId, now) >= OPEN_INVITES)
            throw new ApiException(CommonError.RATE_LIMITED, null);
        limiter.check(INVITE_LIMIT, actorId);
        var expires = now.plus(policy.inviteLasts());
        invites.save(new RoomInvite(roomId, userId, actorId, now, expires));
        String inviter = identity.displayNames(List.of(actorId)).getOrDefault(actorId, "");
        live.tell(
                userId,
                "invited",
                Map.of("roomId", roomId, "roomName", room.getName(), "inviterName", inviter));
        events.publishEvent(
                new RoomInvitedEvent(
                        UUID.randomUUID(),
                        userId,
                        roomId,
                        room.getName(),
                        actorId,
                        inviter,
                        expires));
    }

    @Override
    @Transactional
    public void withdrawInvite(UUID actorId, UUID roomId, UUID userId) {
        if (!userId.equals(actorId)) access.hosted(actorId, roomId);
        invites.findById(new RoomInvite.Key(roomId, userId)).ifPresent(invites::delete);
    }

    @Override
    public void signOut(UUID actorId, String cookie) {
        calls.signOut(actorId, cookie);
        live.signOut(actorId, cookie);
    }

    @Override
    @Transactional(readOnly = true)
    public List<UUID> openOf(UUID userId) {
        return rooms.findOpenOf(userId);
    }

    @Override
    @Transactional
    public void leaveForGood(UUID userId, UUID roomId) {
        var room = rooms.findLockedById(roomId).filter(Room::isOpen).orElse(null);
        if (room == null) return;
        members.findActive(roomId, userId).ifPresent(member -> end(member, "LEFT", Instant.now()));
        if (room.getHostId().equals(userId)) replaceHost(room);
    }

    @Override
    @Transactional
    public void separate(UUID a, UUID b) {
        // In a fixed order, so two of these never wait for each other.
        members.findTogether(a, b).stream()
                .sorted(Comparator.comparing(RoomMember::getRoomId))
                .forEach(member -> {
                    rooms.findLockedById(member.getRoomId());
                    end(member, "REMOVED", Instant.now());
                });
    }

    @Override
    @Transactional
    public void notePresence(Instant now) {
        var present = live.present();
        if (present.isEmpty()) return;
        present.forEach((roomId, people) -> members.touch(roomId, people, now));
        rooms.touch(present.keySet(), now);
    }

    @Override
    @Transactional
    public void keep(Instant now) {
        invites.deleteExpired(now);
        messages.deleteOld(now);
        for (UUID id : rooms.findIdle(now.minus(policy.idle()), CLOSED_AT_ONCE))
            rooms.findLockedById(id).filter(Room::isOpen).ifPresent(room -> close(room, "IDLE"));
    }

    private void write(Room room, SaveRoomRequest request) {
        room.setName(request.name().strip());
        room.setDescription(
                request.description() == null || request.description().isBlank()
                        ? null
                        : request.description().strip());
        room.setPrivacy(request.privacy());
        room.setMaxMembers(request.maxMembers());
    }

    private void requireFewRooms(UUID userId) {
        if (members.countActiveOf(userId) >= policy.joined())
            throw new ApiException(
                    RoomError.TOO_MANY_MEMBERSHIPS, Map.of("limit", policy.joined()));
    }

    /** Hosts whose rooms do not exist for this learner. Never empty, as queries need. */
    private Set<UUID> hidden(UUID userId) {
        var hidden = new HashSet<>(community.blocked(userId));
        if (hidden.isEmpty()) hidden.add(new UUID(0, 0));
        return hidden;
    }

    private List<RoomCardResponse> cards(
            List<Room> found, boolean joined, Map<UUID, Integer> unread) {
        if (found.isEmpty()) return List.of();
        var names = identity.displayNames(found.stream().map(Room::getHostId).toList());
        var ids = found.stream().map(Room::getId).toList();
        var now = Instant.now();
        var seats =
                members.countActive(ids).stream()
                        .collect(Collectors.toMap(RoomSeats::roomId, seat -> (int) seat.taken()));
        var clocks =
                timers.findByRoomIdIn(ids).stream()
                        .collect(Collectors.toMap(StudyTimer::getRoomId, Function.identity()));
        var next =
                plans.findNext(ids, now).stream()
                        .collect(Collectors.toMap(RoomNextPlan::roomId, RoomNextPlan::startsAt));
        return found.stream()
                .map(room -> {
                    var clock = clocks.get(room.getId());
                    clock.advance(now);
                    return mapper.toCard(
                            room,
                            names.get(room.getHostId()),
                            seats.getOrDefault(room.getId(), 0),
                            live.present(room.getId()).size(),
                            joined,
                            unread.getOrDefault(room.getId(), 0),
                            clock.getFocusMinutes(),
                            clock.getShortBreakMinutes(),
                            clock.isRunning() ? clock.getPhase() : null,
                            clock.getEndsAt(),
                            next.get(room.getId()));
                })
                .toList();
    }

    private List<RoomGuestResponse> guests(Collection<UUID> ids) {
        var names = identity.displayNames(ids);
        return ids.stream()
                .filter(names::containsKey)
                .map(id -> new RoomGuestResponse(id, names.get(id)))
                .toList();
    }

    private static ApiException notFound() {
        return new ApiException(CommonError.NOT_FOUND, null);
    }
}
