package com.bandup.modules.vocabulary.dto.response;

import java.time.Instant;
import java.util.Map;

import io.swagger.v3.oas.annotations.media.Schema;

/** Post every field unchanged as multipart/form-data, then the file as the last part. */
public record DeckCoverUploadResponse(
        @Schema(description = "Send it back as uploadKey when saving the picture") String key,
        String url,
        Map<String, String> fields,
        Instant expiresAt) {}
