package com.bandup.modules.control.service.impl;

import static com.bandup.infrastructure.erasure.ErasureStep.anonymise;
import static com.bandup.infrastructure.erasure.ErasureStep.delete;
import static com.bandup.infrastructure.erasure.ErasureStep.forget;

import com.bandup.common.erasure.PersonalData;
import com.bandup.infrastructure.erasure.ErasureStep;
import com.bandup.infrastructure.erasure.SchemaEraser;
import com.bandup.infrastructure.erasure.SchemaErasers;

import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Map;
import java.util.UUID;

/** What was opened for one person, and their name on what they decided as administrator. */
@Service
public class ControlErasureServiceImpl implements PersonalData {
    private static final List<ErasureStep> STEPS =
            List.of(
                    delete("feature_person", "user_id = :user"),
                    anonymise("feature_person", "created_by"),
                    anonymise("announcement", "created_by"),
                    // What was done to this account stays: target_id says so, by id alone.
                    anonymise("admin_action", "actor_id"),
                    forget("feature", "updated_by"),
                    forget("setting", "updated_by"));

    private final SchemaEraser eraser;

    ControlErasureServiceImpl(SchemaErasers erasers) {
        eraser = erasers.of("control");
    }

    @Override
    public String part() {
        return "control";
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
