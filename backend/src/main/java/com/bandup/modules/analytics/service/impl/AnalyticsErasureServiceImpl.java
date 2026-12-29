package com.bandup.modules.analytics.service.impl;

import static com.bandup.infrastructure.erasure.ErasureStep.delete;

import com.bandup.common.erasure.PersonalData;
import com.bandup.infrastructure.erasure.ErasureStep;
import com.bandup.infrastructure.erasure.SchemaEraser;
import com.bandup.infrastructure.erasure.SchemaErasers;

import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Map;
import java.util.UUID;

/** How one learner worked. What all answers to a question tell together stays. */
@Service
public class AnalyticsErasureServiceImpl implements PersonalData {
    private static final List<ErasureStep> STEPS =
            List.of(
                    delete("attempt_event", "user_id = :user"),
                    delete("question_signal", "user_id = :user"),
                    delete("skill_progress", "user_id = :user"),
                    delete("attempt_analysis", "user_id = :user"),
                    delete("user_baseline", "user_id = :user"),
                    delete("reported_score", "user_id = :user"));

    private final SchemaEraser eraser;

    AnalyticsErasureServiceImpl(SchemaErasers erasers) {
        eraser = erasers.of("analytics");
    }

    @Override
    public String part() {
        return "analytics";
    }

    @Override
    public Map<String, Long> count(UUID userId) {
        return Map.of();
    }

    @Override
    public void erase(UUID userId) {
        eraser.run(userId, STEPS);
    }
}
