package com.bandup.modules.practice.scoring.service;

import com.bandup.modules.practice.attempt.entity.Attempt;
import com.bandup.modules.practice.scoring.dto.response.GradingResponse;
import com.bandup.modules.practice.scoring.entity.WritingGrade;
import com.bandup.modules.practice.scoring.entity.WritingWork;
import com.bandup.modules.practice.scoring.enumType.GradingRefusal;

import java.util.Map;
import java.util.Optional;
import java.util.UUID;

/** AI grading of essays. One essay is one use of the learner's plan. */
public interface GradingService {
    /**
     * Takes one use and queues the essay. Asking again returns the grading that is waiting or done.
     *
     * @param attempt submitted, and locked by the caller's transaction
     */
    GradingResponse request(Attempt attempt, UUID questionId);

    /**
     * Gives zero for the writing part of a mock exam in which nothing was written. There is nothing
     * AI could grade, so without this the exam would never get an overall score.
     *
     * @return false when there is an essay to grade
     */
    boolean gradeUnwritten(Attempt attempt);

    /** The newest grading of each essay, by question. */
    Map<UUID, GradingResponse> latest(Attempt attempt);

    /** The essays that cannot be graded, by question. What a grading would cost is not checked. */
    Map<UUID, GradingRefusal> refusals(Attempt attempt);

    void enqueue(UUID gradingId);

    /** Empty when it is no longer waiting. */
    Optional<WritingWork> prepare(UUID gradingId);

    /**
     * Stores the grade, unless the grading is no longer waiting. A grade that breaks the rubric
     * fails the grading.
     *
     * @param attempt locked by the caller's transaction
     * @return true when this completed the writing score of the attempt
     */
    boolean succeed(Attempt attempt, UUID gradingId, String model, WritingGrade grade);

    /** Gives the use back, unless the grading is no longer waiting. */
    void fail(UUID gradingId, String reason);
}
