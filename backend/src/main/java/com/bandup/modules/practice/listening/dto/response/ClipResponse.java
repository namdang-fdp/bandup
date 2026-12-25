package com.bandup.modules.practice.listening.dto.response;

import com.bandup.modules.practice.listening.enumType.ClipMediaKind;
import com.bandup.modules.practice.listening.enumType.ClipSource;

import java.time.Instant;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

public record ClipResponse(
        UUID id,
        ClipSource source,
        @Schema(
                        types = {"string", "null"},
                        description = "Null when a part of a test has no name; show partCode")
                String title,
        @Schema(
                        types = {"string", "null"},
                        description = "Null for a lesson")
                String testTitle,
        @Schema(
                        types = {"string", "null"},
                        description = "Null for a lesson")
                String partCode,
        @Schema(
                        types = {"string", "null"},
                        description = "Only for a lesson")
                String topic,
        @Schema(
                        types = {"string", "null"},
                        description = "Only for a lesson")
                String level,
        ClipMediaKind mediaKind,
        @Schema(
                        types = {"string", "null"},
                        description = "Signed; works for one hour")
                String posterUrl,
        @Schema(
                        types = {"integer", "null"},
                        description = "Null until the clip is prepared")
                Integer durationMs,
        int sentenceCount,
        @Schema(description = "False: no times, so only the whole file can be played")
                boolean timed,
        @Schema(description = "Sentences I wrote down") int dictationDone,
        @Schema(description = "Sentences I repeated") int shadowingDone,
        @Schema(
                        types = {"string", "null"},
                        description = "Null when I never practised it")
                Instant lastPractisedAt) {}
