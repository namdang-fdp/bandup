package com.bandup.modules.room.service;

import com.bandup.modules.room.dto.request.SavePlanRequest;
import com.bandup.modules.room.dto.response.PlanScoreResponse;
import com.bandup.modules.room.dto.response.StudyPlanResponse;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/** Times a room studies together, who is reminded of them, and the scores of a shared test. */
public interface PlanService {
    List<StudyPlanResponse> list(UUID actorId, UUID roomId);

    StudyPlanResponse create(UUID actorId, UUID roomId, SavePlanRequest request);

    StudyPlanResponse update(UUID actorId, UUID roomId, UUID planId, SavePlanRequest request);

    void delete(UUID actorId, UUID roomId, UUID planId);

    void remind(UUID actorId, UUID roomId, UUID planId, boolean wanted);

    /** The board that is open now: only who chose to be on it. */
    List<PlanScoreResponse> scores(UUID actorId, UUID roomId, UUID planId);

    /** Only an own, submitted attempt at the planned test, from an hour before the start on. */
    void share(UUID actorId, UUID roomId, UUID planId, UUID attemptId);

    void unshare(UUID actorId, UUID roomId, UUID planId);

    /** Reminds, and moves repeated plans on. */
    void tick(Instant now);

    void keep(Instant now);
}
