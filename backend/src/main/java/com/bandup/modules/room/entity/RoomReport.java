package com.bandup.modules.room.entity;

import com.bandup.infrastructure.persistence.BaseEntity;
import com.bandup.modules.room.enumType.ReportKind;
import com.bandup.modules.room.enumType.ReportReason;
import com.bandup.modules.room.enumType.ReportStatus;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;

import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.UUID;

/** Something a learner wants an administrator to look at. */
@Entity
@Table(schema = "room", name = "room_report")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class RoomReport extends BaseEntity {
    @Enumerated(EnumType.STRING)
    private ReportKind kind;

    private UUID roomId;

    /** Whom it is about, also the author of a message. Null for a room. */
    private UUID userId;

    private UUID messageId;

    /** As it was when reported, so deleting the message does not hide it from administrators. */
    private String messageText;

    /** Null some time after the report was handled, like the two texts. */
    private UUID reporterId;

    @Enumerated(EnumType.STRING)
    private ReportReason reason;

    private String note;

    @Enumerated(EnumType.STRING)
    private ReportStatus status;

    private UUID handledBy;
    private Instant handledAt;

    public RoomReport(
            UUID reporterId,
            UUID roomId,
            UUID userId,
            RoomMessage message,
            ReportReason reason,
            String note) {
        this.reporterId = reporterId;
        this.roomId = roomId;
        this.userId = userId;
        this.reason = reason;
        this.note = note;
        status = ReportStatus.OPEN;
        if (message == null) {
            kind = userId == null ? ReportKind.ROOM : ReportKind.USER;
            return;
        }
        kind = ReportKind.MESSAGE;
        messageId = message.getId();
        messageText = message.getContent();
    }

    /** Handing it back to the queue is possible too. */
    public void handle(ReportStatus outcome, UUID by, Instant now) {
        boolean open = outcome == ReportStatus.OPEN;
        status = outcome;
        handledBy = open ? null : by;
        handledAt = open ? null : now;
    }
}
