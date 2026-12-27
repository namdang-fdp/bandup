package com.bandup.modules.practice.speaking.entity;

import java.util.List;
import java.util.UUID;

/** Everything a job needs to have one session graded, read before it calls the AI service. */
public record SpeakingWork(UUID userId, Input input) {
    public record Input(
            String exam,
            String language,
            List<Answer> answers,
            int wordsPerMinute,
            int longPauses,
            int fillers,
            List<String> weakWords) {}

    public record Answer(int part, String question, String answer) {}
}
