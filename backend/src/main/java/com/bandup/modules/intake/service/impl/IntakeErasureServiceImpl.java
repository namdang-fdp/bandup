package com.bandup.modules.intake.service.impl;

import static com.bandup.infrastructure.erasure.ErasureStep.anonymise;
import static com.bandup.infrastructure.erasure.ErasureStep.delete;

import com.bandup.common.erasure.PersonalData;
import com.bandup.infrastructure.erasure.ErasureStep;
import com.bandup.infrastructure.erasure.SchemaEraser;
import com.bandup.infrastructure.erasure.SchemaErasers;

import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Map;
import java.util.UUID;

/** Packages one person sent. Those of others stay with every step, without saying who took it. */
@Service
public class IntakeErasureServiceImpl implements PersonalData {
    private static final List<ErasureStep> STEPS =
            List.of(
                    delete("item_view", "reviewer_id = :user"),
                    delete("package", "sender_id = :user"),
                    anonymise("package_action", "actor_id"));

    private final SchemaEraser eraser;

    IntakeErasureServiceImpl(SchemaErasers erasers) {
        eraser = erasers.of("intake");
    }

    @Override
    public String part() {
        return "intake";
    }

    @Override
    public Map<String, Long> count(UUID userId) {
        return Map.of("packages", eraser.count("package", "sender_id = :user", userId));
    }

    @Override
    public void erase(UUID userId) {
        eraser.run(userId, STEPS);
    }
}
