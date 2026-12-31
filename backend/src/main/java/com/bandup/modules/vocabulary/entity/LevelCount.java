package com.bandup.modules.vocabulary.entity;

import com.bandup.modules.vocabulary.enumType.WordLevel;

import java.util.UUID;

/** How many cards of a submission have this level. */
public record LevelCount(UUID submissionId, WordLevel level, long cards) {}
