package com.bandup.modules.practice.attempt.service;

import com.bandup.modules.practice.attempt.dto.response.AttemptResponse;
import com.bandup.modules.practice.attempt.dto.response.PlacementResponse;
import com.bandup.modules.practice.enumType.Skill;

import java.util.UUID;

/** Short tests, one for each skill, that tell learners where they start. */
public interface PlacementService {
    PlacementResponse get(UUID actorId);

    /** Goes on with the open one if there is any. */
    AttemptResponse start(UUID actorId, Skill skill);

    /** Which test learners get from now on; null for none. Open attempts go on. */
    void choose(UUID actorId, Skill skill, UUID testId);
}
