package com.bandup.modules.room.entity;

import com.bandup.modules.room.enumType.RoomRole;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import org.hibernate.annotations.UuidGenerator;

import java.time.Instant;
import java.util.UUID;

/** One stay. Closing the page does not end it; coming back after leaving starts another one. */
@Entity
@Table(schema = "room", name = "room_member")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class RoomMember {
    @Id
    @GeneratedValue
    @UuidGenerator(style = UuidGenerator.Style.VERSION_7)
    private UUID id;

    private UUID roomId;
    private UUID userId;

    @Setter
    @Enumerated(EnumType.STRING)
    private RoomRole role;

    private Instant joinedAt;
    private Instant leftAt;
    @Setter private Instant lastSeenAt;

    /** The newest message they have seen. */
    @Setter private UUID lastReadId;

    public RoomMember(UUID roomId, UUID userId, RoomRole role, Instant now) {
        this.roomId = roomId;
        this.userId = userId;
        this.role = role;
        joinedAt = now;
        lastSeenAt = now;
    }

    public boolean isHost() {
        return role == RoomRole.HOST;
    }

    public void leave(Instant now) {
        leftAt = now;
    }
}
