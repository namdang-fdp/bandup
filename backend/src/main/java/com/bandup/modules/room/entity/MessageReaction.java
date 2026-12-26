package com.bandup.modules.room.entity;

import com.bandup.modules.room.enumType.ReactionKind;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;

import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.UUID;

/** One per person and message; another choice replaces it. */
@Entity
@Table(schema = "room", name = "message_reaction")
@IdClass(MessageReaction.Key.class)
@Getter
@AllArgsConstructor
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class MessageReaction {
    public record Key(UUID messageId, UUID userId) {}

    @Id private UUID messageId;
    @Id private UUID userId;

    @Enumerated(EnumType.STRING)
    private ReactionKind kind;

    private Instant createdAt;
}
