package com.bandup.modules.room.service;

import com.bandup.modules.room.dto.request.TimerActionRequest;
import com.bandup.modules.room.dto.request.TimerSettingsRequest;
import com.bandup.modules.room.dto.response.StudyResponse;
import com.bandup.modules.room.dto.response.TimerResponse;

import java.time.Instant;
import java.util.UUID;

public interface TimerService {
    TimerResponse get(UUID actorId, UUID roomId);

    TimerResponse act(UUID actorId, UUID roomId, TimerActionRequest request);

    TimerResponse configure(UUID actorId, UUID roomId, TimerSettingsRequest request);

    StudyResponse alone(UUID actorId);

    StudyResponse actAlone(UUID actorId, TimerActionRequest request);

    StudyResponse configureAlone(UUID actorId, TimerSettingsRequest request);

    /** Moves every clock whose phase ended. */
    void tick(Instant now);

    /** Stops the clocks nobody is there for. */
    void stopForgotten(Instant now);
}
