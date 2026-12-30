package com.bandup.modules.room.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.modules.identity.api.IdentityApi;
import com.bandup.modules.room.dto.request.ListAdminRoomsRequest;
import com.bandup.modules.room.dto.response.AdminAlleyResponse;
import com.bandup.modules.room.dto.response.AdminReportResponse;
import com.bandup.modules.room.dto.response.AdminRoomResponse;
import com.bandup.modules.room.dto.response.CallLockResponse;
import com.bandup.modules.room.dto.response.RoomTotalsResponse;
import com.bandup.modules.room.entity.CallLock;
import com.bandup.modules.room.entity.Room;
import com.bandup.modules.room.entity.RoomMember;
import com.bandup.modules.room.entity.RoomMessage;
import com.bandup.modules.room.entity.RoomReport;
import com.bandup.modules.room.entity.RoomSeats;
import com.bandup.modules.room.enumType.CallEnd;
import com.bandup.modules.room.enumType.ReportStatus;
import com.bandup.modules.room.enumType.RoomKind;
import com.bandup.modules.room.enumType.RoomStatus;
import com.bandup.modules.room.mapper.ModerationMapper;
import com.bandup.modules.room.policy.RoomSearchPolicy;
import com.bandup.modules.room.repository.CallLockRepository;
import com.bandup.modules.room.repository.CallSeatRepository;
import com.bandup.modules.room.repository.RoomMemberRepository;
import com.bandup.modules.room.repository.RoomMessageRepository;
import com.bandup.modules.room.repository.RoomReportRepository;
import com.bandup.modules.room.repository.RoomRepository;
import com.bandup.modules.room.repository.StudyIntervalRepository;
import com.bandup.modules.room.service.AlleyLockService;
import com.bandup.modules.room.service.AlleyService;
import com.bandup.modules.room.service.CallBudgetService;
import com.bandup.modules.room.service.CallExitService;
import com.bandup.modules.room.service.MessageService;
import com.bandup.modules.room.service.ModerationService;
import com.bandup.modules.room.service.RoomLiveService;
import com.bandup.modules.room.service.RoomService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.extern.slf4j.Slf4j;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;

@Slf4j
@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class ModerationServiceImpl implements ModerationService {
    private static final Duration LOOK_BACK = Duration.ofDays(30);

    RoomRepository rooms;
    RoomMemberRepository members;
    RoomMessageRepository texts;
    RoomReportRepository reports;
    StudyIntervalRepository intervals;
    CallSeatRepository seats;
    CallLockRepository locks;
    RoomService roomService;
    MessageService messages;
    CallExitService exits;
    CallBudgetService budget;
    RoomLiveService live;
    AlleyService alleys;
    AlleyLockService silenced;
    IdentityApi identity;
    ModerationMapper mapper;

    @Override
    @Transactional(readOnly = true)
    public RoomTotalsResponse totals() {
        var now = Instant.now();
        return new RoomTotalsResponse(
                rooms.countByKindAndStatus(RoomKind.STUDY, RoomStatus.OPEN),
                members.countPeople(),
                (int) live.present().values().stream().flatMap(Set::stream).distinct().count(),
                seats.countTaken(),
                intervals.sumSince(now.minus(LOOK_BACK), now),
                reports.countByStatus(ReportStatus.OPEN),
                rooms.countByKindAndStatus(RoomKind.ALLEY, RoomStatus.OPEN),
                members.findStrolling().size(),
                budget.budget(now));
    }

    @Override
    @Transactional(readOnly = true)
    public Page<AdminRoomResponse> rooms(ListAdminRoomsRequest request) {
        var found =
                rooms.search(
                        request.status(),
                        RoomSearchPolicy.pattern(request.q()),
                        PageRequest.of(request.page(), request.size()));
        if (found.isEmpty()) return found.map(room -> null);
        var ids = found.stream().map(Room::getId).toList();
        var names = identity.displayNames(found.stream().map(Room::getHostId).toList());
        var inside = counted(members.countActive(ids));
        var reported = counted(reports.countOpen(ids));
        return found.map(room ->
                mapper.toRoom(
                        room,
                        names.get(room.getHostId()),
                        inside.getOrDefault(room.getId(), 0),
                        live.present(room.getId()).size(),
                        reported.getOrDefault(room.getId(), 0)));
    }

    private static Map<UUID, Integer> counted(List<RoomSeats> rows) {
        return rows.stream().collect(Collectors.toMap(RoomSeats::roomId, row -> (int) row.taken()));
    }

    @Override
    @Transactional(readOnly = true)
    public List<AdminAlleyResponse> alleys() {
        var strolling = members.findStrolling();
        var names =
                identity.displayNames(
                        strolling.stream().map(RoomMember::getUserId).collect(Collectors.toSet()));
        var inside = strolling.stream().collect(Collectors.groupingBy(RoomMember::getRoomId));
        return rooms.findOpenAlleys().stream()
                .map(room ->
                        new AdminAlleyResponse(
                                room.getId(),
                                room.getCreatedAt(),
                                inside.getOrDefault(room.getId(), List.of()).stream()
                                        .sorted(Comparator.comparing(RoomMember::getJoinedAt))
                                        .map(member ->
                                                new AdminAlleyResponse.Person(
                                                        member.getUserId(),
                                                        names.get(member.getUserId()),
                                                        member.getJoinedAt()))
                                        .toList()))
                .toList();
    }

    @Override
    @Transactional
    public void showOut(UUID actorId, UUID roomId, UUID userId) {
        alleys.showOut(userId, roomId);
        log.info("Administrator {} showed {} out of alley {}", actorId, userId, roomId);
    }

    @Override
    @Transactional
    public void close(UUID actorId, UUID roomId) {
        roomService.moderate(roomId);
        log.info("Administrator {} closed room {}", actorId, roomId);
    }

    @Override
    @Transactional(readOnly = true)
    public Page<AdminReportResponse> reports(boolean handled, int page, int size) {
        var at = PageRequest.of(page, size);
        var found =
                handled
                        ? reports.findByStatusNotOrderByHandledAtDesc(ReportStatus.OPEN, at)
                        : reports.findByStatusOrderById(ReportStatus.OPEN, at);
        var about = byId(rooms, found.stream().map(RoomReport::getRoomId), Room::getId);
        var said = byId(texts, found.stream().map(RoomReport::getMessageId), RoomMessage::getId);
        var locked = byId(locks, found.stream().map(RoomReport::getUserId), CallLock::getUserId);
        var names =
                identity.displayNames(
                        found.stream()
                                .flatMap(report ->
                                        Stream.of(
                                                report.getUserId(),
                                                report.getReporterId(),
                                                report.getHandledBy()))
                                .filter(Objects::nonNull)
                                .collect(Collectors.toSet()));
        return found.map(report -> {
            UUID userId = report.getUserId();
            var message = said.get(report.getMessageId());
            return mapper.toReport(
                    report,
                    about.get(report.getRoomId()),
                    userId == null
                            ? null
                            : new AdminReportResponse.Person(
                                    userId,
                                    names.get(userId),
                                    locked.containsKey(userId) && !locked.get(userId).isAutomatic(),
                                    locked.containsKey(userId) && locked.get(userId).isAutomatic()),
                    message != null && !message.isDeleted(),
                    names.get(report.getReporterId()),
                    names.get(report.getHandledBy()));
        });
    }

    private static <T> Map<UUID, T> byId(
            JpaRepository<T, UUID> source, Stream<UUID> ids, Function<T, UUID> id) {
        return source.findAllById(ids.filter(Objects::nonNull).collect(Collectors.toSet())).stream()
                .collect(Collectors.toMap(id, Function.identity()));
    }

    @Override
    @Transactional
    public void handle(UUID actorId, UUID reportId, ReportStatus status) {
        var report = find(reportId);
        // The first one to handle it stays the one who did.
        if (report.getStatus() != status) report.handle(status, actorId, Instant.now());
        if (report.getUserId() != null) silenced.settle(report.getUserId());
    }

    @Override
    @Transactional
    public void deleteMessage(UUID actorId, UUID reportId) {
        var report = find(reportId);
        if (report.getMessageId() == null) throw notFound();
        messages.moderate(report.getMessageId());
        log.info("Administrator {} deleted message {}", actorId, report.getMessageId());
    }

    @Override
    @Transactional(readOnly = true)
    public List<CallLockResponse> locks() {
        var found = locks.findAll(Sort.by(Sort.Direction.DESC, "createdAt"));
        var names =
                identity.displayNames(
                        found.stream()
                                .flatMap(lock -> Stream.of(lock.getUserId(), lock.getLockedBy()))
                                .filter(Objects::nonNull)
                                .collect(Collectors.toSet()));
        return found.stream()
                .map(lock ->
                        new CallLockResponse(
                                lock.getUserId(),
                                names.get(lock.getUserId()),
                                names.get(lock.getLockedBy()),
                                lock.isAutomatic(),
                                lock.getCreatedAt()))
                .toList();
    }

    @Override
    @Transactional
    public void lock(UUID actorId, UUID userId) {
        if (identity.displayNames(List.of(userId)).isEmpty()) throw notFound();
        // An administrator has looked now, and this lock takes its place.
        silenced.lift(userId);
        if (!locks.existsById(userId)) {
            locks.saveAndFlush(new CallLock(userId, actorId, Instant.now()));
            log.info("Administrator {} locked calls of {}", actorId, userId);
        }
        exits.leave(userId, CallEnd.LOCKED);
    }

    @Override
    @Transactional
    public void unlock(UUID actorId, UUID userId) {
        silenced.lift(userId);
        locks.findById(userId)
                .ifPresent(lock -> {
                    locks.delete(lock);
                    log.info("Administrator {} unlocked calls of {}", actorId, userId);
                });
    }

    private RoomReport find(UUID reportId) {
        return reports.findById(reportId).orElseThrow(ModerationServiceImpl::notFound);
    }

    private static ApiException notFound() {
        return new ApiException(CommonError.NOT_FOUND, null);
    }
}
