package com.bandup.modules.engagement.entity;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;

import lombok.Getter;

import java.util.UUID;

/** This module's copy of what two learners are to each other; community owns the truth. */
@Entity
@Table(schema = "engagement", name = "friend_pair")
@IdClass(FriendPair.Key.class)
@Getter
public class FriendPair {
    public record Key(UUID userId, UUID otherId) {}

    @Id private UUID userId;
    @Id private UUID otherId;
    private boolean friends;
    private boolean blocked;
    private int revision;

    public UUID other(UUID id) {
        return id.equals(userId) ? otherId : userId;
    }
}
