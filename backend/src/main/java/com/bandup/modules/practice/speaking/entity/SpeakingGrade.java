package com.bandup.modules.practice.speaking.entity;

import com.bandup.modules.practice.scoring.entity.GradingFeedback;

import java.util.List;

/**
 * What the AI service returns for one session. It has no score for the pronunciation, only words
 * about it. Contract: ai-service/tests/contract/speaking-gradings.json.
 *
 * @param weakest the turn of the answer to look at first, or null
 * @param answers without those that did not work
 */
public record SpeakingGrade(
        int promptVersion,
        List<SpeakingMark> criteria,
        String pronunciation,
        GradingFeedback feedback,
        Integer weakest,
        List<AnswerFeedback> answers) {}
