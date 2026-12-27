package com.bandup.modules.content.lesson.dto.response;

import com.bandup.modules.content.lesson.enumType.LessonLevel;
import com.bandup.modules.content.lesson.enumType.LessonMediaKind;
import com.bandup.modules.content.lesson.enumType.LessonStatus;
import com.bandup.modules.content.lesson.enumType.LessonTopic;
import com.bandup.modules.content.lesson.enumType.TranscriptStatus;

import java.time.Instant;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

public record LessonResponse(
        UUID id,
        String title,
        LessonTopic topic,
        LessonLevel level,
        String sourceName,
        String sourceUrl,
        LessonMediaKind mediaKind,
        @Schema(description = "Signed; works for one hour") String mediaUrl,
        @Schema(
                        types = {"string", "null"},
                        description = "Signed; works for one hour")
                String posterUrl,
        boolean burnedInCaptions,
        String transcript,
        @Schema(description = "DRAFTING while the machine listens; FAILED when it could not")
                TranscriptStatus transcriptStatus,
        LessonStatus status,
        @Schema(
                        types = {"string", "null"},
                        description =
                                "Of a lesson that came in a package and waits; changes with every edit")
                UUID reviewRevision,
        Instant createdAt,
        @Schema(types = {"string", "null"}) Instant publishedAt) {}
