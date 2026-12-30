package com.bandup.modules.practice.speaking.dto.response;

import java.time.Instant;
import java.util.Map;

import io.swagger.v3.oas.annotations.media.Schema;

/** Post every field unchanged as multipart/form-data, then the WAV file as the last part. */
public record SpeakingTryUploadResponse(
        @Schema(description = "Send it back as uploadKey") String key,
        String url,
        Map<String, String> fields,
        Instant expiresAt) {}
