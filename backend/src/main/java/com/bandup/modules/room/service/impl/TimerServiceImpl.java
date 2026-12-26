package com.bandup.modules.room.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.infrastructure.ratelimit.RateLimit;
import com.bandup.infrastructure.ratelimit.RateLimiter;
import com.bandup.modules.identity.api.IdentityApi;
import com.bandup.modules.room.dto.request.TimerActionRequest;
import com.bandup.modules.room.dto.request.TimerSettingsRequest;
import com.bandup.modules.room.dto.response.StudyResponse;
import com.bandup.modules.room.dto.response.TimerResponse;
import com.bandup.modules.room.entity.Room;
import com.bandup.modules.room.entity.StudyInterval;
import com.bandup.modules.room.entity.StudyTimer;
import com.bandup.modules.room.entity.StudyTimer.Shift;
import com.bandup.modules.room.enumType.RoomPart;
import com.bandup.modules.room.enumType.TimerAction;
import com.bandup.modules.room.exception.RoomError;
import com.bandup.modules.room.mapper.StudyMapper;
import com.bandup.modules.room.policy.FocusPolicy;
import com.bandup.modules.room.repository.StudyIntervalRepository;
import com.bandup.modules.room.repository.StudySessionRepository;
import com.bandup.modules.room.repository.StudyTimerRepository;
import com.bandup.modules.room.service.FocusService;
import com.bandup.modules.room.service.RoomAccessService;
import com.bandup.modules.room.service.RoomLiveService;
import com.bandup.modules.room.service.TimerService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class TimerServiceImpl implements TimerService {
    private static final RateLimit LIMIT = new RateLimit("study-timer", 60, 3000);
    private static final Limit AT_ONCE = Limit.of(200);

    StudyTimerRepository timers;
    StudySessionRepository sessions;
    StudyIntervalRepository intervals;
    RoomAccessService access;
    FocusService focus;
    FocusPolicy policy;
    RoomLiveService live;
    StudyMapper mapper;
    IdentityApi identity;
    RateLimiter limiter;
    TransactionTemplate transaction;

    // Reading catches up in memory only. The next tick stores it.
    @Override
    @Transactional(readOnly = true)
    public TimerResponse get(UUID actorId, UUID roomId) {
        var room = access.joined(actorId, roomId);
        var timer = timers.findByRoomId(roomId).orElseGet(() -> StudyTimer.ofRoom(roomId));
        var now = now();
        timer.advance(now);
        return mapper.toResponse(timer, mayControl(actorId, room, timer), now);
    }

    @Override
    @Transactional
    public TimerResponse act(UUID actorId, UUID roomId, TimerActionRequest request) {
        var room = access.joined(actorId, roomId);
        var timer = ofRoom(roomId);
        requireControl(actorId, room, timer);
        limiter.check(LIMIT, actorId);
        var now = now();
        press(timer, request, now);
        live.changed(roomId, RoomPart.TIMER);
        return mapper.toResponse(timer, true, now);
    }

    @Override
    @Transactional
    public TimerResponse configure(UUID actorId, UUID roomId, TimerSettingsRequest request) {
        var room = access.joined(actorId, roomId);
        var timer = ofRoom(roomId);
        requireControl(actorId, room, timer);
        limiter.check(LIMIT, actorId);
        var now = now();
        configure(timer, request, now);
        // A guest who may press the buttons does not decide who else may.
        if (room.getHostId().equals(actorId)) timer.setGuestsControl(request.guestsControl());
        live.changed(roomId, RoomPart.TIMER);
        return mapper.toResponse(timer, true, now);
    }

    @Override
    @Transactional(readOnly = true)
    public StudyResponse alone(UUID actorId) {
        var timer = timers.findByUserId(actorId).orElseGet(() -> StudyTimer.ofLearner(actorId));
        return study(actorId, timer, now());
    }

    @Override
    @Transactional
    public StudyResponse actAlone(UUID actorId, TimerActionRequest request) {
        limiter.check(LIMIT, actorId);
        var timer = ofLearner(actorId);
        var now = now();
        if (request.action() == TimerAction.START || request.action() == TimerAction.RESUME)
            focus.takeOver(actorId, timer, now);
        press(timer, request, now);
        focus.seen(actorId, Set.of(), true, now);
        return study(actorId, timer, now);
    }

    @Override
    @Transactional
    public StudyResponse configureAlone(UUID actorId, TimerSettingsRequest request) {
        limiter.check(LIMIT, actorId);
        var timer = ofLearner(actorId);
        var now = now();
        configure(timer, request, now);
        return study(actorId, timer, now);
    }

    @Override
    public void tick(Instant now) {
        for (UUID id : timers.findDue(now, AT_ONCE)) move(id, timer -> timer.advance(now));
    }

    @Override
    public void stopForgotten(Instant now) {
        for (UUID id : timers.findForgotten(now.minus(policy.absent()), AT_ONCE))
            move(id, timer -> timer.reset(now));
    }

    private void move(UUID timerId, Function<StudyTimer, List<Shift>> change) {
        transaction.executeWithoutResult(status ->
                timers.findLockedById(timerId)
                        .ifPresent(timer -> {
                            var shifts = change.apply(timer);
                            if (shifts.isEmpty()) return;
                            focus.follow(timer, shifts);
                            if (timer.getRoomId() != null)
                                live.changed(timer.getRoomId(), RoomPart.TIMER);
                            else live.tell(timer.getUserId(), "study", "TIMER");
                        }));
    }

    private void press(StudyTimer timer, TimerActionRequest request, Instant now) {
        focus.follow(timer, timer.advance(now));
        if (timer.getVersion() != request.version())
            throw new ApiException(RoomError.TIMER_MOVED, null);
        focus.follow(
                timer,
                switch (request.action()) {
                    case START -> timer.start(now);
                    case PAUSE -> timer.pause(now);
                    case RESUME -> timer.resume(now);
                    case SKIP -> timer.skip(now);
                    case RESET -> timer.reset(now);
                });
    }

    private void configure(StudyTimer timer, TimerSettingsRequest request, Instant now) {
        focus.follow(timer, timer.advance(now));
        if (!timer.isIdle() && timer.getMode() != request.mode())
            throw new ApiException(RoomError.TIMER_RUNNING, null);
        timer.configure(
                request.mode(),
                request.focusMinutes(),
                request.shortBreakMinutes(),
                request.longBreakMinutes(),
                request.rounds());
    }

    private StudyTimer ofRoom(UUID roomId) {
        return timers.findLockedByRoomId(roomId)
                .orElseGet(() -> timers.saveAndFlush(StudyTimer.ofRoom(roomId)));
    }

    private StudyTimer ofLearner(UUID userId) {
        return timers.findLockedByUserId(userId)
                .orElseGet(() -> timers.saveAndFlush(StudyTimer.ofLearner(userId)));
    }

    private StudyResponse study(UUID userId, StudyTimer timer, Instant now) {
        timer.advance(now);
        var session =
                sessions.findRunning(userId)
                        .map(running ->
                                mapper.toSession(
                                        running,
                                        intervals.findOpen(running.getId()).isPresent(),
                                        policy.idleAt(running.getLastActiveAt())))
                        .orElse(null);
        return new StudyResponse(
                mapper.toResponse(timer, true, now), session, today(userId, now), now);
    }

    private long today(UUID userId, Instant now) {
        var zone = identity.timeZone(userId);
        var midnight = LocalDate.ofInstant(now, zone).atStartOfDay(zone).toInstant();
        return intervals.findSince(userId, midnight).stream()
                .mapToLong(interval -> secondsWithin(interval, midnight, now))
                .sum();
    }

    private static long secondsWithin(StudyInterval interval, Instant from, Instant now) {
        var start = interval.getStartedAt().isBefore(from) ? from : interval.getStartedAt();
        var end = interval.getEndedAt() == null ? now : interval.getEndedAt();
        return Math.max(0, Duration.between(start, end).toSeconds());
    }

    /** As exact as the database, so everybody reads the same moment as whoever pressed. */
    private static Instant now() {
        return Instant.now().truncatedTo(ChronoUnit.MILLIS);
    }

    private static boolean mayControl(UUID actorId, Room room, StudyTimer timer) {
        return timer.isGuestsControl() || room.getHostId().equals(actorId);
    }

    private static void requireControl(UUID actorId, Room room, StudyTimer timer) {
        if (!mayControl(actorId, room, timer)) throw new ApiException(RoomError.NOT_HOST, null);
    }
}
