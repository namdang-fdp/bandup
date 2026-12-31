package com.bandup.modules.practice.api;

import com.bandup.modules.practice.api.dto.AttemptReport;
import com.bandup.modules.practice.api.dto.LatestPart;
import com.bandup.modules.practice.api.dto.SpeakingTurn;
import com.bandup.modules.practice.api.dto.SubmittedAttempt;

import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

/** Learners' work for the modules that observe it. */
public interface PracticeApi {
    /**
     * An attempt in any state. Nobody's rights are checked here: a caller that acts for a learner
     * compares the {@code userId}. An unknown id is NOT_FOUND.
     */
    AttemptReport attempt(UUID attemptId);

    /**
     * Codes of the parts this learner submitted in any of these tests. Whoever is not in here must
     * not read what others write about a part: it may give the answers away. For the same reason it
     * is empty while the learner takes one of these tests as a mock exam.
     */
    Set<String> submittedParts(UUID userId, Collection<UUID> testIds);

    /**
     * Who of these waits for the speaking room, is called, or just came out. The others are left
     * out. Cheap enough to ask every few seconds.
     */
    Map<UUID, SpeakingTurn> speakingTurns(Collection<UUID> userIds);

    /** For jobs. Empty when it is unknown or not submitted. */
    Optional<SubmittedAttempt> submitted(UUID attemptId);

    /**
     * The same for the learner, who may see answers now: NOT_FOUND for somebody else's,
     * ATTEMPT_NOT_SUBMITTED, or TEST_UNDER_EXAM while the learner takes the test as a mock exam.
     */
    SubmittedAttempt submitted(UUID userId, UUID attemptId);

    /** Newest first. Leaves out tests the learner is taking as a mock exam. */
    List<LatestPart> latestParts(UUID userId);

    /** Submitted attempts of everyone with an id above {@code after}, lowest first. For jobs. */
    List<UUID> submittedAttempts(UUID after, int limit);
}
