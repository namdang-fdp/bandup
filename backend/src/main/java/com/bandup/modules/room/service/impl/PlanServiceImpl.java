package com.bandup.modules.room.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.infrastructure.ratelimit.RateLimit;
import com.bandup.infrastructure.ratelimit.RateLimiter;
import com.bandup.modules.community.api.CommunityApi;
import com.bandup.modules.content.api.ContentApi;
import com.bandup.modules.identity.api.IdentityApi;
import com.bandup.modules.practice.api.PracticeApi;
import com.bandup.modules.room.dto.request.SavePlanRequest;
import com.bandup.modules.room.dto.response.PlanScoreResponse;
import com.bandup.modules.room.dto.response.StudyPlanResponse;
import com.bandup.modules.room.entity.PlanReminder;
import com.bandup.modules.room.entity.PlanScore;
import com.bandup.modules.room.entity.StudyPlan;
import com.bandup.modules.room.enumType.RoomPart;
import com.bandup.modules.room.event.StudyReminderEvent;
import com.bandup.modules.room.exception.RoomError;
import com.bandup.modules.room.mapper.StudyPlanMapper;
import com.bandup.modules.room.policy.PlanPolicy;
import com.bandup.modules.room.repository.PlanReminderRepository;
import com.bandup.modules.room.repository.PlanScoreRepository;
import com.bandup.modules.room.repository.RoomRepository;
import com.bandup.modules.room.repository.StudyPlanRepository;
import com.bandup.modules.room.service.PlanService;
import com.bandup.modules.room.service.RoomAccessService;
import com.bandup.modules.room.service.RoomLiveService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class PlanServiceImpl implements PlanService {
    private static final RateLimit LIMIT = new RateLimit("room-plan", 20, 200);
    private static final int PER_ROOM = 20;
    private static final Limit AT_ONCE = Limit.of(100);
    private static final Duration OVER_KEPT = Duration.ofDays(7);
    private static final Duration SCORES_KEPT = Duration.ofDays(30);

    StudyPlanRepository plans;
    PlanReminderRepository reminders;
    PlanScoreRepository scores;
    RoomRepository rooms;
    RoomAccessService access;
    RoomLiveService live;
    ContentApi content;
    PracticeApi practice;
    CommunityApi community;
    IdentityApi identity;
    StudyPlanMapper mapper;
    RateLimiter limiter;
    ApplicationEventPublisher events;
    TransactionTemplate transaction;

    @Override
    @Transactional(readOnly = true)
    public List<StudyPlanResponse> list(UUID actorId, UUID roomId) {
        access.joined(actorId, roomId);
        return responses(actorId, plans.findByRoomIdOrderByStartsAt(roomId));
    }

    @Override
    @Transactional
    public StudyPlanResponse create(UUID actorId, UUID roomId, SavePlanRequest request) {
        access.hosted(actorId, roomId);
        if (plans.countByRoomId(roomId) >= PER_ROOM)
            throw new ApiException(RoomError.TOO_MANY_PLANS, Map.of("limit", PER_ROOM));
        limiter.check(LIMIT, actorId);
        var plan = new StudyPlan();
        plan.setRoomId(roomId);
        plan.setCreatedBy(actorId);
        write(actorId, plan, request);
        plans.save(plan);
        live.changed(roomId, RoomPart.PLANS);
        return responses(actorId, List.of(plan)).getFirst();
    }

    @Override
    @Transactional
    public StudyPlanResponse update(
            UUID actorId, UUID roomId, UUID planId, SavePlanRequest request) {
        access.hosted(actorId, roomId);
        var plan = find(roomId, planId);
        limiter.check(LIMIT, actorId);
        write(actorId, plan, request);
        live.changed(roomId, RoomPart.PLANS);
        return responses(actorId, List.of(plan)).getFirst();
    }

    private void write(UUID actorId, StudyPlan plan, SavePlanRequest request) {
        var now = Instant.now();
        boolean moved = !request.startsAt().equals(plan.getStartsAt());
        if (moved
                && (request.startsAt().isBefore(now)
                        || request.startsAt().isAfter(now.plus(Duration.ofDays(366)))))
            throw new ApiException(RoomError.PLAN_TIME_INVALID, null);
        if (request.testId() != null && !request.testId().equals(plan.getTestId()))
            requireOpen(request.testId());
        plan.setTitle(request.title().strip());
        plan.setMinutes(request.minutes());
        // A new name alone leaves the rounds, and with them the open board, as they were.
        if (moved || request.repeats() != plan.getRepeats()) plan.setFirstAt(request.startsAt());
        plan.setRepeats(request.repeats());
        plan.setTestId(request.testId());
        if (moved) plan.setZone(identity.timeZone(actorId).getId());
        plan.arrange(now);
    }

    private void requireOpen(UUID testId) {
        if (!content.outline(testId).open()) throw notFound();
    }

    @Override
    @Transactional
    public void delete(UUID actorId, UUID roomId, UUID planId) {
        access.hosted(actorId, roomId);
        plans.delete(find(roomId, planId));
        live.changed(roomId, RoomPart.PLANS);
    }

    @Override
    @Transactional
    public void remind(UUID actorId, UUID roomId, UUID planId, boolean wanted) {
        access.joined(actorId, roomId);
        find(roomId, planId);
        var key = new PlanReminder.Key(planId, actorId);
        if (!wanted) reminders.findById(key).ifPresent(reminders::delete);
        else if (!reminders.existsById(key))
            reminders.save(new PlanReminder(planId, actorId, Instant.now()));
    }

    @Override
    @Transactional(readOnly = true)
    public List<PlanScoreResponse> scores(UUID actorId, UUID roomId, UUID planId) {
        access.joined(actorId, roomId);
        var board = PlanPolicy.latest(find(roomId, planId), Instant.now());
        if (board == null) return List.of();
        var hidden = community.blocked(actorId);
        var shared =
                scores.findBoard(planId, board).stream()
                        .filter(score -> !hidden.contains(score.getUserId()))
                        .toList();
        var names = identity.displayNames(shared.stream().map(PlanScore::getUserId).toList());
        return shared.stream()
                .filter(score -> names.containsKey(score.getUserId()))
                .map(score ->
                        new PlanScoreResponse(
                                score.getUserId(),
                                names.get(score.getUserId()),
                                score.getUserId().equals(actorId),
                                score.getAttemptId(),
                                practice.attempt(score.getAttemptId()).scores().stream()
                                        .map(mapper::toScore)
                                        .toList()))
                .sorted(Comparator.comparing(PlanServiceImpl::points).reversed())
                .toList();
    }

    private static BigDecimal points(PlanScoreResponse row) {
        return row.scores().stream()
                .map(PlanScoreResponse.SkillScore::rawScore)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    @Override
    @Transactional
    public void share(UUID actorId, UUID roomId, UUID planId, UUID attemptId) {
        access.joined(actorId, roomId);
        var plan = find(roomId, planId);
        var now = Instant.now();
        var board = PlanPolicy.latest(plan, now);
        var attempt = practice.attempt(attemptId);
        if (!attempt.userId().equals(actorId)) throw notFound();
        if (board == null
                || !attempt.testId().equals(plan.getTestId())
                || attempt.submittedAt() == null
                || attempt.submittedAt().isBefore(board.minus(PlanPolicy.EARLY)))
            throw new ApiException(RoomError.ATTEMPT_NOT_PLANNED, null);
        limiter.check(LIMIT, actorId);
        // Another attempt takes the place of the first.
        scores.save(new PlanScore(planId, board, actorId, attemptId, now));
        live.changed(roomId, RoomPart.PLANS);
    }

    @Override
    @Transactional
    public void unshare(UUID actorId, UUID roomId, UUID planId) {
        access.joined(actorId, roomId);
        var board = PlanPolicy.latest(find(roomId, planId), Instant.now());
        if (board == null) return;
        scores.findById(new PlanScore.Key(planId, board, actorId))
                .ifPresent(score -> {
                    scores.delete(score);
                    live.changed(roomId, RoomPart.PLANS);
                });
    }

    @Override
    public void tick(Instant now) {
        for (UUID planId : plans.findDue(now, AT_ONCE))
            transaction.executeWithoutResult(
                    status -> plans.findLockedById(planId).ifPresent(plan -> advance(plan, now)));
    }

    private void advance(StudyPlan plan, Instant now) {
        // After a long restart it may have begun, and then it is no news any more.
        if (plan.getRemindAt() != null
                && !plan.getRemindAt().isAfter(now)
                && plan.getStartsAt().isAfter(now)) tell(plan);
        plan.arrange(now);
        // Everybody sees when it comes round again.
        live.changed(plan.getRoomId(), RoomPart.PLANS);
    }

    private void tell(StudyPlan plan) {
        String room = rooms.findById(plan.getRoomId()).orElseThrow().getName();
        for (UUID userId : reminders.findPeople(plan.getId())) {
            live.tell(
                    userId,
                    "reminder",
                    Map.of(
                            "roomId",
                            plan.getRoomId(),
                            "roomName",
                            room,
                            "title",
                            plan.getTitle(),
                            "startsAt",
                            plan.getStartsAt()));
            events.publishEvent(
                    new StudyReminderEvent(
                            UUID.randomUUID(),
                            userId,
                            plan.getRoomId(),
                            room,
                            plan.getId(),
                            plan.getTitle(),
                            plan.getStartsAt()));
        }
    }

    @Override
    @Transactional
    public void keep(Instant now) {
        plans.deleteOver(now.minus(OVER_KEPT));
        scores.deleteBefore(now.minus(SCORES_KEPT));
    }

    private List<StudyPlanResponse> responses(UUID actorId, List<StudyPlan> found) {
        if (found.isEmpty()) return List.of();
        var now = Instant.now();
        var wanted = reminders.findWanted(actorId, found.stream().map(StudyPlan::getId).toList());
        var titles =
                content.titles(
                        found.stream()
                                .map(StudyPlan::getTestId)
                                .filter(Objects::nonNull)
                                .collect(Collectors.toSet()));
        return found.stream()
                .map(plan -> {
                    var board = PlanPolicy.latest(plan, now);
                    UUID testId = plan.getTestId();
                    return mapper.toResponse(
                            plan,
                            testId == null
                                    ? null
                                    : new StudyPlanResponse.PlannedTest(testId, titles.get(testId)),
                            wanted.contains(plan.getId()),
                            board == null ? null : board.minus(PlanPolicy.EARLY));
                })
                .toList();
    }

    private StudyPlan find(UUID roomId, UUID planId) {
        return plans.findByIdAndRoomId(planId, roomId).orElseThrow(PlanServiceImpl::notFound);
    }

    private static ApiException notFound() {
        return new ApiException(CommonError.NOT_FOUND, null);
    }
}
