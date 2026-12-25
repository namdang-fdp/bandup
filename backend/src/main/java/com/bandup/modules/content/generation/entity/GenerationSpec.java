package com.bandup.modules.content.generation.entity;

import com.bandup.modules.content.generation.enumType.TestLevel;

import java.util.List;
import java.util.UUID;

/**
 * What was asked for. The samples are chosen before the job starts: a second run must send the same
 * words, or ai-service refuses its request id.
 */
public record GenerationSpec(
        String partCode, String topic, TestLevel level, List<UUID> sampleIds) {}
