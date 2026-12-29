package com.bandup.modules.monitor.service.impl;

import static com.bandup.infrastructure.erasure.ErasureStep.delete;

import com.bandup.common.erasure.PersonalData;
import com.bandup.infrastructure.erasure.ErasureStep;
import com.bandup.infrastructure.erasure.SchemaEraser;
import com.bandup.infrastructure.erasure.SchemaErasers;

import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Map;
import java.util.UUID;

/** Which pages one person opened and what failed for them. Totals stay. */
@Service
public class MonitorErasureServiceImpl implements PersonalData {
    private static final List<ErasureStep> STEPS =
            List.of(
                    delete("visit", "user_id = :user"),
                    delete("user_day", "user_id = :user"),
                    delete("failure", "user_id = :user"));

    private final SchemaEraser eraser;

    MonitorErasureServiceImpl(SchemaErasers erasers) {
        eraser = erasers.of("monitor");
    }

    @Override
    public String part() {
        return "monitor";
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
