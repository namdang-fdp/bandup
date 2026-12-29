package com.bandup.modules.content.catalog.entity;

import com.bandup.modules.content.catalog.enumType.Skill;
import com.bandup.modules.content.catalog.enumType.TestTopic;

import java.util.UUID;

/** Query result: a part without its passage. */
public record PartSection(
        UUID testId,
        UUID id,
        Skill skill,
        String partCode,
        String title,
        TestTopic topic,
        Integer durationSeconds) {}
