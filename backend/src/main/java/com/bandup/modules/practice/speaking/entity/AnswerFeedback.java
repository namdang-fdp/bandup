package com.bandup.modules.practice.speaking.entity;

import com.bandup.modules.practice.scoring.entity.GradingFeedback;

import java.util.List;

/**
 * What the AI says about one answer, without a score. Every quote is an exact piece of it.
 *
 * @param turn of the answer
 * @param reasons empty for silence, like the corrections
 * @param better empty when there was nothing to build on
 */
public record AnswerFeedback(
        int turn,
        List<Reason> reasons,
        List<String> next,
        List<GradingFeedback.Correction> corrections,
        String better) {
    public record Reason(String quote, String comment) {}

    public boolean complete() {
        return reasons != null && next != null && corrections != null && better != null;
    }
}
