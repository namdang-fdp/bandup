package com.bandup.modules.room.mapper;

import com.bandup.modules.room.dto.response.SharedTaskResponse;
import com.bandup.modules.room.dto.response.StudyResponse;
import com.bandup.modules.room.dto.response.TaskResponse;
import com.bandup.modules.room.dto.response.TimerResponse;
import com.bandup.modules.room.entity.StudySession;
import com.bandup.modules.room.entity.StudyTask;
import com.bandup.modules.room.entity.StudyTimer;

import org.mapstruct.Mapper;

import java.time.Instant;

@Mapper(componentModel = "spring")
public interface StudyMapper {
    TimerResponse toResponse(StudyTimer timer, boolean mayControl, Instant now);

    TaskResponse toResponse(StudyTask task);

    SharedTaskResponse toShared(StudyTask task, String displayName);

    StudyResponse.Session toSession(StudySession session, boolean focusing, Instant idleAt);
}
