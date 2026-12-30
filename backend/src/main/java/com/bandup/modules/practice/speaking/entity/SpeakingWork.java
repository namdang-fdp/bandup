package com.bandup.modules.practice.speaking.entity;

import com.bandup.modules.practice.scoring.entity.GradingFeedback;

import java.util.List;
import java.util.UUID;

/** Everything a job needs to have one session graded, read before it calls the AI service. */
public record SpeakingWork(UUID userId, Input input) {
    /**
     * @param graded the grade when only the feedback on these answers is missing, or null
     */
    public record Input(
            String exam,
            String language,
            List<Answer> answers,
            int wordsPerMinute,
            int longPauses,
            int fillers,
            List<String> weakWords,
            Graded graded) {}

    public record Answer(int turn, int part, String question, String answer) {}

    public record Graded(
            List<SpeakingMark> criteria, String pronunciation, GradingFeedback feedback) {}
}
