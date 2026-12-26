package com.bandup.modules.room.service.impl;

import com.bandup.modules.room.entity.StudyInterval;
import com.bandup.modules.room.entity.StudySession;
import com.bandup.modules.room.entity.StudyTimer;
import com.bandup.modules.room.entity.StudyTimer.Shift;
import com.bandup.modules.room.enumType.TimerStatus;
import com.bandup.modules.room.event.FocusFinishedEvent;
import com.bandup.modules.room.policy.FocusPolicy;
import com.bandup.modules.room.repository.StudyIntervalRepository;
import com.bandup.modules.room.repository.StudySessionRepository;
import com.bandup.modules.room.repository.StudyTimerRepository;
import com.bandup.modules.room.service.FocusService;
import com.bandup.modules.room.service.RoomLiveService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Instant;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

@Service
@EnableConfigurationProperties(FocusPolicy.class)
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class FocusServiceImpl implements FocusService {
    private static final Limit AT_ONCE = Limit.of(200);
    private static final UUID NO_ROOM = new UUID(0, 0);

    StudyTimerRepository timers;
    StudySessionRepository sessions;
    StudyIntervalRepository intervals;
    RoomLiveService live;
    FocusPolicy policy;
    ApplicationEventPublisher events;
    TransactionTemplate transaction;

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public void follow(StudyTimer timer, List<Shift> shifts) {
        var now = Instant.now();
        for (Shift shift : shifts) {
            if (shift.over()) running(timer).forEach(session -> end(session, shift.at()));
            else if (shift.focusing()) {
                Set<UUID> people =
                        timer.getRoomId() == null
                                ? Set.of(timer.getUserId())
                                : live.present(timer.getRoomId());
                people.forEach(userId -> begin(userId, timer, shift.at(), now));
                running(timer).forEach(session -> open(session, shift.at()));
            } else running(timer).forEach(session -> pause(session, shift.at()));
        }
    }

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public void takeOver(UUID userId, StudyTimer timer, Instant now) {
        sessions.findRunningLocked(userId)
                .filter(session -> !belongs(session, timer))
                .ifPresent(session -> end(session, now));
    }

    @Override
    @Transactional
    public void arrive(UUID userId, UUID roomId, Instant now) {
        // Always the clock before the session, or two transactions wait for each other.
        var clock = timers.findLockedByRoomId(roomId);
        // Whoever comes back after too long does not get the time in between.
        endIfOver(userId, now);
        clock.filter(timer -> timer.getStatus() == TimerStatus.RUNNING)
                .ifPresent(timer -> {
                    begin(userId, timer, now, now);
                    if (timer.isFocusing())
                        sessions.findRunningLocked(userId)
                                .filter(session -> belongs(session, timer))
                                .ifPresent(session -> open(session, now));
                });
    }

    @Override
    @Transactional
    public void leave(UUID userId, UUID roomId, Instant now) {
        sessions.findRunningLocked(userId)
                .filter(session -> roomId.equals(session.getRoomId()))
                .ifPresent(session -> end(session, now));
    }

    @Override
    @Transactional
    public void seen(UUID userId, Set<UUID> roomIds, boolean active, Instant now) {
        var rooms = roomIds.isEmpty() ? Set.of(NO_ROOM) : roomIds;
        // Back after the session had ended: the clock may still be running.
        int touched =
                sessions.touch(
                        userId,
                        rooms,
                        active,
                        now,
                        now.minus(policy.absent()),
                        now.minus(policy.idle()));
        if (touched == 0 && active) roomIds.forEach(roomId -> arrive(userId, roomId, now));
    }

    @Override
    public void sweep(Instant now) {
        for (UUID userId :
                sessions.findStale(now.minus(policy.absent()), now.minus(policy.idle()), AT_ONCE))
            transaction.executeWithoutResult(status -> endIfOver(userId, now));
        transaction.executeWithoutResult(status -> {
            for (var done : intervals.findSettled(now.minus(policy.settled()), AT_ONCE)) {
                done.setAnnounced(true);
                events.publishEvent(
                        new FocusFinishedEvent(
                                done.getId(),
                                done.getUserId(),
                                done.getStartedAt(),
                                done.getEndedAt()));
            }
        });
    }

    private void endIfOver(UUID userId, Instant now) {
        sessions.findRunningLocked(userId)
                .ifPresent(session -> {
                    var over =
                            policy.over(
                                    session.getRoomId() == null,
                                    session.getLastSeenAt(),
                                    session.getLastActiveAt(),
                                    now);
                    if (over != null) end(session, over);
                });
    }

    /** Whoever focuses elsewhere at this moment goes on doing that. */
    private void begin(UUID userId, StudyTimer timer, Instant at, Instant now) {
        Optional<StudySession> current = sessions.findRunningLocked(userId);
        if (current.isPresent()) {
            if (belongs(current.get(), timer)
                    || intervals.findOpen(current.get().getId()).isPresent()) return;
            end(current.get(), now);
        }
        sessions.insertIfAbsent(UUID.randomUUID(), userId, timer.getRoomId(), at, now);
    }

    private List<StudySession> running(StudyTimer timer) {
        return timer.getRoomId() != null
                ? sessions.findRunningInRoomLocked(timer.getRoomId())
                : sessions.findRunningLocked(timer.getUserId()).stream()
                        .filter(session -> belongs(session, timer))
                        .toList();
    }

    private static boolean belongs(StudySession session, StudyTimer timer) {
        return Objects.equals(session.getRoomId(), timer.getRoomId());
    }

    private void open(StudySession session, Instant at) {
        if (intervals.findOpen(session.getId()).isPresent()) return;
        var from = at.isBefore(session.getStartedAt()) ? session.getStartedAt() : at;
        intervals.saveAndFlush(new StudyInterval(session, from));
    }

    private void pause(StudySession session, Instant at) {
        intervals.findOpen(session.getId()).ifPresent(interval -> cut(interval, at));
        session.setFocusSeconds(focusOf(session));
    }

    /** May lie before the last stretch: somebody who vanished ends when last seen. */
    private void end(StudySession session, Instant at) {
        for (var interval : intervals.findByStudySessionId(session.getId()))
            if (interval.getEndedAt() == null || interval.getEndedAt().isAfter(at))
                cut(interval, at);
        session.setFocusSeconds(focusOf(session));
        // Nothing to remember of somebody who only looked in.
        if (intervals.findByStudySessionId(session.getId()).isEmpty()) sessions.delete(session);
        else session.end(at);
        sessions.flush();
    }

    private void cut(StudyInterval interval, Instant at) {
        if (at.isAfter(interval.getStartedAt())) interval.setEndedAt(at);
        else intervals.delete(interval);
        intervals.flush();
    }

    private int focusOf(StudySession session) {
        return (int)
                intervals.findByStudySessionId(session.getId()).stream()
                        .filter(interval -> interval.getEndedAt() != null)
                        .mapToLong(StudyInterval::seconds)
                        .sum();
    }
}
