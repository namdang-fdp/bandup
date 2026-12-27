package com.bandup.modules.practice.scoring.entity;

import java.util.List;
import java.util.UUID;

import com.fasterxml.jackson.annotation.JsonInclude;

/** Everything a job needs to have one essay graded, read before it calls the AI service. */
public record WritingWork(UUID attemptId, UUID userId, Input input) {
    /**
     * @param pictureUrls left out when empty, so an older AI service still takes the essay
     */
    public record Input(
            String task,
            String prompt,
            String essay,
            String language,
            @JsonInclude(JsonInclude.Include.NON_EMPTY) List<String> pictureUrls) {}
}
