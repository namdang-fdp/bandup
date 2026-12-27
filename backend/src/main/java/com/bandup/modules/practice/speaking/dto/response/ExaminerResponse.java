package com.bandup.modules.practice.speaking.dto.response;

import com.bandup.modules.practice.speaking.enumType.ExaminerStatus;

import java.time.Instant;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

public record ExaminerResponse(
        UUID id,
        String name,
        @Schema(example = "en-US-JennyNeural") String voice,
        @Schema(description = "Everybody can choose it") boolean shared,
        @Schema(description = "I made it") boolean mine,
        ExaminerStatus status,
        @Schema(
                        types = {"string", "null"},
                        description = "A short code when it FAILED")
                String error,
        @Schema(
                        types = {"string", "null"},
                        description = "A VRM file. Signed; works for one hour. Null until READY")
                String modelUrl,
        @Schema(types = {"integer", "null"}) Long modelBytes,
        @Schema(
                        types = {"string", "null"},
                        description =
                                "Head and shoulders on a transparent background. Signed; works for one hour. Null for a while after READY")
                String portraitUrl,
        Instant createdAt) {}
