package com.bandup.modules.practice.speaking.entity;

import com.bandup.infrastructure.ai.SpeechAccount;

import java.util.List;
import java.util.UUID;

/**
 * Everything a job needs to have one try heard. Contract:
 * ai-service/tests/contract/speaking-tries.json.
 */
public record SpeakingTryWork(UUID userId, Input input) {
    public record Input(
            String question,
            String first,
            List<String> advice,
            String language,
            String recordingUrl,
            List<SpeechAccount> accounts) {}
}
