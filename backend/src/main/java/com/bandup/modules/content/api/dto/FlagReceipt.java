package com.bandup.modules.content.api.dto;

import java.time.Instant;
import java.util.UUID;

/** The report a learner has open. Without a question the whole test is meant. */
public record FlagReceipt(UUID id, UUID questionId, String reason, Instant createdAt) {}
