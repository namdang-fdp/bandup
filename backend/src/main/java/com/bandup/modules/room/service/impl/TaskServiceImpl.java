package com.bandup.modules.room.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.infrastructure.ratelimit.RateLimit;
import com.bandup.infrastructure.ratelimit.RateLimiter;
import com.bandup.modules.community.api.CommunityApi;
import com.bandup.modules.identity.api.IdentityApi;
import com.bandup.modules.room.dto.request.CreateTaskRequest;
import com.bandup.modules.room.dto.request.UpdateTaskRequest;
import com.bandup.modules.room.dto.response.SharedTaskResponse;
import com.bandup.modules.room.dto.response.TaskResponse;
import com.bandup.modules.room.entity.StudyTask;
import com.bandup.modules.room.enumType.RoomPart;
import com.bandup.modules.room.exception.RoomError;
import com.bandup.modules.room.mapper.StudyMapper;
import com.bandup.modules.room.repository.StudyTaskRepository;
import com.bandup.modules.room.service.RoomAccessService;
import com.bandup.modules.room.service.RoomLiveService;
import com.bandup.modules.room.service.TaskService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.Stream;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class TaskServiceImpl implements TaskService {
    private static final RateLimit LIMIT = new RateLimit("study-task", 60, 2000);
    private static final int PER_DAY = 50;

    StudyTaskRepository tasks;
    RoomAccessService access;
    RoomLiveService live;
    CommunityApi community;
    IdentityApi identity;
    StudyMapper mapper;
    RateLimiter limiter;

    @Override
    @Transactional(readOnly = true)
    public List<TaskResponse> list(UUID actorId, LocalDate day) {
        return tasks.findByUserIdAndDayOrderByCreatedAt(actorId, day).stream()
                .map(mapper::toResponse)
                .toList();
    }

    @Override
    @Transactional
    public TaskResponse create(UUID actorId, CreateTaskRequest request) {
        requirePlausible(request.day());
        if (request.roomId() != null) access.joined(actorId, request.roomId());
        requireSpace(actorId, request.day());
        limiter.check(LIMIT, actorId);
        var task = new StudyTask();
        task.setUserId(actorId);
        task.setTitle(request.title().strip());
        task.setDay(request.day());
        task.setRoomId(request.roomId());
        tasks.save(task);
        announce(task.getRoomId());
        return mapper.toResponse(task);
    }

    @Override
    @Transactional
    public TaskResponse update(UUID actorId, UUID taskId, UpdateTaskRequest request) {
        var task = own(actorId, taskId);
        var shownIn = task.getRoomId();
        if (request.roomId() != null && !request.roomId().equals(shownIn))
            access.joined(actorId, request.roomId());
        if (!request.day().equals(task.getDay())) {
            requirePlausible(request.day());
            requireSpace(actorId, request.day());
        }
        limiter.check(LIMIT, actorId);
        task.setTitle(request.title().strip());
        task.setDay(request.day());
        task.setDone(request.done(), Instant.now());
        task.setRoomId(request.roomId());
        Stream.of(shownIn, request.roomId()).distinct().forEach(this::announce);
        return mapper.toResponse(task);
    }

    @Override
    @Transactional
    public void delete(UUID actorId, UUID taskId) {
        var task = own(actorId, taskId);
        tasks.delete(task);
        announce(task.getRoomId());
    }

    @Override
    @Transactional(readOnly = true)
    public List<SharedTaskResponse> shared(UUID actorId, UUID roomId) {
        access.joined(actorId, roomId);
        var now = Instant.now();
        var today = LocalDate.ofInstant(now, ZoneOffset.UTC);
        var hidden = community.blocked(actorId);
        var found =
                tasks.findShared(roomId, today.minusDays(1), today.plusDays(1)).stream()
                        .filter(task -> !hidden.contains(task.getUserId()))
                        .toList();
        var people = found.stream().map(StudyTask::getUserId).collect(Collectors.toSet());
        var names = identity.displayNames(people);
        // Everybody's own today: past midnight the list starts empty again.
        Map<UUID, LocalDate> days =
                people.stream()
                        .collect(
                                Collectors.toMap(
                                        id -> id,
                                        id -> LocalDate.ofInstant(now, identity.timeZone(id))));
        return found.stream()
                .filter(task -> task.getDay().equals(days.get(task.getUserId())))
                .filter(task -> names.containsKey(task.getUserId()))
                .map(task -> mapper.toShared(task, names.get(task.getUserId())))
                .toList();
    }

    private StudyTask own(UUID actorId, UUID taskId) {
        return tasks.findByIdAndUserId(taskId, actorId)
                .orElseThrow(() -> new ApiException(CommonError.NOT_FOUND, null));
    }

    private void announce(UUID roomId) {
        if (Objects.nonNull(roomId)) live.changed(roomId, RoomPart.TASKS);
    }

    private void requireSpace(UUID actorId, LocalDate day) {
        if (tasks.countByUserIdAndDay(actorId, day) >= PER_DAY)
            throw new ApiException(RoomError.TOO_MANY_TASKS, Map.of("limit", PER_DAY));
    }

    private static void requirePlausible(LocalDate day) {
        var today = LocalDate.now(ZoneOffset.UTC);
        if (day.isBefore(today.minusYears(1)) || day.isAfter(today.plusYears(1)))
            throw new ApiException(CommonError.INVALID_REQUEST, null);
    }
}
