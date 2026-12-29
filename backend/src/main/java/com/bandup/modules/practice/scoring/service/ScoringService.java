package com.bandup.modules.practice.scoring.service;

import com.bandup.modules.content.api.dto.TestKey;
import com.bandup.modules.content.api.dto.TestOutline;
import com.bandup.modules.practice.attempt.entity.Attempt;
import com.bandup.modules.practice.attempt.entity.AttemptSection;
import com.bandup.modules.practice.scoring.dto.response.OverallScoreResponse;
import com.bandup.modules.practice.scoring.dto.response.ScoreResponse;
import com.bandup.modules.practice.scoring.entity.AnswerMark;

import java.math.BigDecimal;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

public interface ScoringService {
    /**
     * Stores the listening and reading scores of an attempt and returns what each answer earned.
     * Call it once, in the transaction that closes the attempt. Writing is left out.
     */
    List<AnswerMark> grade(Attempt attempt, TestOutline outline, TestKey key);

    /** Stores the score of one essay. No criteria means a blank essay, which earns zero. */
    void gradeWritingPart(Attempt attempt, AttemptSection part, List<BigDecimal> criteria);

    /**
     * Stores the writing score of an attempt whose essays are all graded or blank. Call it once.
     *
     * @param criteria the scores of every writing part that was taken, by part code
     */
    void gradeWriting(Attempt attempt, TestOutline outline, Map<String, List<BigDecimal>> criteria);

    /**
     * Stores the speaking score of a mock exam. Doing it again changes nothing.
     *
     * @param mean of the criteria, on the scale of the exam
     */
    void gradeSpeaking(Attempt attempt, BigDecimal mean);

    /** The score of a whole mock exam, once all four skills have one. */
    Optional<OverallScoreResponse> overall(UUID attemptId);

    /** Parts in the order of the paper, then the skills. */
    List<ScoreResponse> scores(UUID attemptId);

    /** Whole skills only, by attempt. Attempts without a score are absent. */
    Map<UUID, List<ScoreResponse>> skillScores(Collection<UUID> attemptIds);

    /** Scores of single parts, by attempt. Attempts without one are absent. */
    Map<UUID, List<ScoreResponse>> partScores(Collection<UUID> attemptIds);
}
