package com.bandup.modules.community.entity;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;

import lombok.Getter;

import java.time.Instant;
import java.util.UUID;

/** One learner's own choice. Two who block each other have two rows. */
@Entity
@Table(schema = "community", name = "block")
@IdClass(Block.Key.class)
@Getter
public class Block {
    public record Key(UUID blockerId, UUID blockedId) {}

    @Id private UUID blockerId;
    @Id private UUID blockedId;
    private Instant createdAt;
}
