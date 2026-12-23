package com.bandup.modules.practice.scoring.service;

import com.bandup.modules.content.api.dto.TestKey;
import com.bandup.modules.content.api.dto.TestOutline;
import com.bandup.modules.practice.attempt.entity.Attempt;
import com.bandup.modules.practice.scoring.dto.response.ScoreResponse;
import com.bandup.modules.practice.scoring.entity.AnswerMark;

import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.UUID;

public interface ScoringService {
    /**
     * Stores the listening and reading scores of an attempt and returns what each answer earned.
     * Call it once, in the transaction that closes the attempt. Writing is left out.
     */
    List<AnswerMark> grade(Attempt attempt, TestOutline outline, TestKey key);

    /** Parts in the order of the paper, then the skills. */
    List<ScoreResponse> scores(UUID attemptId);

    /** Whole skills only, by attempt. Attempts without a score are absent. */
    Map<UUID, List<ScoreResponse>> skillScores(Collection<UUID> attemptIds);
}
