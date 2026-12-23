package com.bandup.modules.content.catalog.dto.response;

import java.time.Instant;
import java.util.Map;

import io.swagger.v3.oas.annotations.media.Schema;

/** Post every field unchanged as multipart/form-data, then the file as the last part. */
public record UploadResponse(
        @Schema(description = "Send it back as uploadKey when saving the test") String key,
        String url,
        Map<String, String> fields,
        Instant expiresAt) {}
