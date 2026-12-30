package com.bandup.modules.practice.api;

import com.bandup.modules.practice.api.dto.AttemptReport;
import com.bandup.modules.practice.api.dto.SpeakingTurn;

import java.util.Collection;
import java.util.List;
import java.util.Map;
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

    /** Submitted attempts of everyone with an id above {@code after}, lowest first. For jobs. */
    List<UUID> submittedAttempts(UUID after, int limit);
}
