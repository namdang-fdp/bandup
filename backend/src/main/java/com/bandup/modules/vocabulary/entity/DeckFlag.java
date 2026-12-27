package com.bandup.modules.vocabulary.entity;

import com.bandup.modules.vocabulary.enumType.DeckFlagReason;
import com.bandup.modules.vocabulary.enumType.DeckFlagStatus;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.UUID;

/** Something a learner found wrong with a shared deck. */
@Entity
@Table(schema = "vocabulary", name = "deck_flag")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class DeckFlag {
    @Id private UUID id;

    private UUID deckId;
    private UUID reporterId;

    @Enumerated(EnumType.STRING)
    private DeckFlagReason reason;

    private String note;

    @Enumerated(EnumType.STRING)
    private DeckFlagStatus status;

    private UUID resolvedBy;
    private Instant resolvedAt;
    private Instant createdAt;

    public void close(DeckFlagStatus outcome, UUID actorId) {
        status = outcome;
        resolvedBy = actorId;
        resolvedAt = Instant.now();
    }
}
