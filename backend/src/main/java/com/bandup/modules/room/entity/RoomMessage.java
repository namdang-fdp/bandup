package com.bandup.modules.room.entity;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

import org.hibernate.annotations.UuidGenerator;

import java.time.Duration;
import java.time.Instant;
import java.util.UUID;

/** Plain text. Ids are in the order of writing, so they also serve as positions. */
@Entity
@Table(schema = "room", name = "room_message")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class RoomMessage {
    private static final Duration EDITABLE = Duration.ofMinutes(15);

    @Id
    @GeneratedValue
    @UuidGenerator(style = UuidGenerator.Style.VERSION_7)
    private UUID id;

    private UUID roomId;
    private UUID userId;

    /** Drawn by the page, so sending again after a lost answer does not write twice. */
    private UUID clientId;

    /** Null once deleted: the words are really gone. */
    private String content;

    private UUID replyToId;
    private Instant createdAt;
    private Instant editedAt;
    private Instant deletedAt;

    public RoomMessage(
            UUID roomId, UUID userId, UUID clientId, String content, UUID replyToId, Instant now) {
        this.roomId = roomId;
        this.userId = userId;
        this.clientId = clientId;
        this.content = content;
        this.replyToId = replyToId;
        createdAt = now;
    }

    public boolean isDeleted() {
        return deletedAt != null;
    }

    public boolean isEditable(Instant now) {
        return !isDeleted() && now.isBefore(createdAt.plus(EDITABLE));
    }

    public void edit(String text, Instant now) {
        content = text;
        editedAt = now;
    }

    public void delete(Instant now) {
        content = null;
        deletedAt = now;
    }
}
