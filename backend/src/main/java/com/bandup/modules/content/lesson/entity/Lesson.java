package com.bandup.modules.content.lesson.entity;

import com.bandup.infrastructure.persistence.BaseEntity;
import com.bandup.modules.content.lesson.enumType.LessonLevel;
import com.bandup.modules.content.lesson.enumType.LessonMediaKind;
import com.bandup.modules.content.lesson.enumType.LessonStatus;
import com.bandup.modules.content.lesson.enumType.LessonTopic;
import com.bandup.modules.content.lesson.enumType.TranscriptStatus;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;

import lombok.Getter;
import lombok.Setter;

import java.time.Instant;
import java.util.UUID;

/** One short video or recording. Its files never change. */
@Entity
@Table(schema = "content", name = "lesson")
@Getter
@Setter
public class Lesson extends BaseEntity {
    private String title;

    @Enumerated(EnumType.STRING)
    private LessonTopic topic;

    @Enumerated(EnumType.STRING)
    private LessonLevel level;

    private String sourceName;
    private String sourceUrl;

    @Enumerated(EnumType.STRING)
    private LessonMediaKind mediaKind;

    private String mediaObjectKey;
    private String posterObjectKey;
    private boolean burnedInCaptions;
    private String transcript;

    @Enumerated(EnumType.STRING)
    private TranscriptStatus transcriptStatus = TranscriptStatus.IDLE;

    @Enumerated(EnumType.STRING)
    private LessonStatus status = LessonStatus.DRAFT;

    private UUID createdBy;
    private Instant publishedAt;

    /** Null when it was made on the web. */
    private UUID intakeItemId;

    /** What a reviewer reads; null unless it came in a package and waits for a review. */
    private UUID reviewRevision;

    private int editVersion;

    /** Whoever read it before has to read it again. */
    public void edited() {
        editVersion++;
        if (reviewRevision != null) reviewRevision = UUID.randomUUID();
    }
}
