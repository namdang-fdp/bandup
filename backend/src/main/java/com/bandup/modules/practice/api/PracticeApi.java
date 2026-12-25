package com.bandup.modules.practice.api;

import com.bandup.modules.practice.api.dto.AttemptReport;

import java.util.UUID;

/** Learners' work for the modules that observe it. */
public interface PracticeApi {
    /**
     * An attempt in any state. Nobody's rights are checked here: a caller that acts for a learner
     * compares the {@code userId}. An unknown id is NOT_FOUND.
     */
    AttemptReport attempt(UUID attemptId);
}
