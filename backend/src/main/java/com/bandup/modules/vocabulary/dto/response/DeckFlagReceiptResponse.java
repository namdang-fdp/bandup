package com.bandup.modules.vocabulary.dto.response;

import com.bandup.modules.vocabulary.enumType.DeckFlagReason;

import java.time.Instant;

public record DeckFlagReceiptResponse(DeckFlagReason reason, Instant createdAt) {}
