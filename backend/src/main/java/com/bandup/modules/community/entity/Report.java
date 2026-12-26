package com.bandup.modules.community.entity;

import com.bandup.modules.community.enumType.ReportReason;
import com.bandup.modules.community.enumType.ReportStatus;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import lombok.Getter;

import org.hibernate.annotations.UuidGenerator;

import java.time.Instant;
import java.util.UUID;

/** About an article or a comment. */
@Entity
@Table(schema = "community", name = "report")
@Getter
public class Report {
    @Id
    @GeneratedValue
    @UuidGenerator(style = UuidGenerator.Style.VERSION_7)
    private UUID id;

    /** Null once a closed report is 90 days old. */
    private UUID reporterId;

    private UUID postId;
    private UUID commentId;

    @Enumerated(EnumType.STRING)
    private ReportReason reason;

    private String note;

    @Enumerated(EnumType.STRING)
    private ReportStatus status;

    private Instant createdAt;
    private Instant closedAt;
    private UUID closedBy;

    public void close(ReportStatus status, UUID actorId, Instant now) {
        this.status = status;
        closedBy = actorId;
        closedAt = now;
    }
}
