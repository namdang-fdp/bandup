package com.bandup.modules.room.entity;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;

import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.UUID;

/** Opens the room to one learner, whatever its privacy, until it expires or is used. */
@Entity
@Table(schema = "room", name = "room_invite")
@IdClass(RoomInvite.Key.class)
@Getter
@AllArgsConstructor
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class RoomInvite {
    public record Key(UUID roomId, UUID userId) {}

    @Id private UUID roomId;
    @Id private UUID userId;
    private UUID invitedBy;
    private Instant createdAt;
    private Instant expiresAt;
}
