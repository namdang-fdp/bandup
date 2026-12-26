package com.bandup.modules.room.service;

import com.bandup.modules.room.dto.request.CreateTaskRequest;
import com.bandup.modules.room.dto.request.UpdateTaskRequest;
import com.bandup.modules.room.dto.response.SharedTaskResponse;
import com.bandup.modules.room.dto.response.TaskResponse;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public interface TaskService {
    List<TaskResponse> list(UUID actorId, LocalDate day);

    TaskResponse create(UUID actorId, CreateTaskRequest request);

    TaskResponse update(UUID actorId, UUID taskId, UpdateTaskRequest request);

    void delete(UUID actorId, UUID taskId);

    /** What the members show each other today. */
    List<SharedTaskResponse> shared(UUID actorId, UUID roomId);
}
