package com.bandup.modules.community.dto.response;

import java.time.Instant;
import java.util.Map;

import io.swagger.v3.oas.annotations.media.Schema;

/** Post every field unchanged as multipart/form-data, then the file as the last part. */
public record PostUploadResponse(
        @Schema(description = "Send it back as uploadKey to add the picture") String key,
        String url,
        Map<String, String> fields,
        Instant expiresAt) {}
