package com.bandup.infrastructure.ai;

import com.bandup.common.erasure.PersonalData;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.stereotype.Component;

import java.util.Map;
import java.util.UUID;

/** What the AI service keeps: its ledger with the stored answers. */
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class AiPersonalData implements PersonalData {
    AiServiceAdapter ai;

    @Override
    public String part() {
        return "ai";
    }

    @Override
    public Map<String, Long> count(UUID userId) {
        return Map.of();
    }

    @Override
    public void erase(UUID userId) {
        // Without a service there is no ledger. One that does not answer fails the step instead.
        if (ai.configured()) ai.forget(userId);
    }
}
