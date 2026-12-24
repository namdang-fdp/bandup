package com.bandup.modules.practice.scoring.entity;

import java.util.UUID;

/** Everything a job needs to have one essay graded, read before it calls the AI service. */
public record WritingWork(UUID attemptId, UUID userId, Input input) {
    public record Input(String task, String prompt, String essay, String language) {}
}
