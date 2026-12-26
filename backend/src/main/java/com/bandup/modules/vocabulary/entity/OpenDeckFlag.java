package com.bandup.modules.vocabulary.entity;

import com.bandup.modules.vocabulary.enumType.DeckFlagReason;
import com.bandup.modules.vocabulary.enumType.SubmissionStatus;

import java.time.Instant;
import java.util.UUID;

/** An open report with what reviewers need to know about its deck. */
public record OpenDeckFlag(
        UUID id,
        UUID deckId,
        String deckTitle,
        SubmissionStatus deckStatus,
        UUID ownerId,
        DeckFlagReason reason,
        String note,
        UUID intakeItemId,
        Instant createdAt) {}
