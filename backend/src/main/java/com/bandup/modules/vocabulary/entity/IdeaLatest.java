package com.bandup.modules.vocabulary.entity;

import com.bandup.modules.vocabulary.enumType.IdeaStatus;

import java.time.Instant;
import java.util.UUID;

/** A learner's newest answer to one question. */
public record IdeaLatest(
        UUID questionId, UUID id, IdeaStatus status, Instant createdAt, long missingCount) {}
