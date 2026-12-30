package com.bandup.modules.town.service.impl;

import static com.bandup.infrastructure.erasure.ErasureStep.delete;

import com.bandup.common.erasure.PersonalData;
import com.bandup.infrastructure.erasure.ErasureStep;
import com.bandup.infrastructure.erasure.SchemaEraser;
import com.bandup.infrastructure.erasure.SchemaErasers;

import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Map;
import java.util.UUID;

/** On which days one person talked with Tom. */
@Service
public class TownErasureServiceImpl implements PersonalData {
    private static final List<ErasureStep> STEPS = List.of(delete("visit", "user_id = :user"));

    private final SchemaEraser eraser;

    TownErasureServiceImpl(SchemaErasers erasers) {
        eraser = erasers.of("town");
    }

    @Override
    public String part() {
        return "town";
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
