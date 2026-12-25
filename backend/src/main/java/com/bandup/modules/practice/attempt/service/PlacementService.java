package com.bandup.modules.practice.attempt.service;

import com.bandup.modules.practice.attempt.dto.response.AttemptResponse;
import com.bandup.modules.practice.attempt.dto.response.PlacementResponse;

import java.util.UUID;

/** Short tests, one for listening and one for reading, that tell learners where they start. */
public interface PlacementService {
    PlacementResponse get(UUID actorId);

    /** Goes on with the open one if there is any. */
    AttemptResponse start(UUID actorId, String skill);

    /** Which test learners get from now on; null for none. Open attempts go on. */
    void choose(UUID actorId, String skill, UUID testId);
}
