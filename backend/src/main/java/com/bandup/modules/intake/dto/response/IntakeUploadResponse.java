package com.bandup.modules.intake.dto.response;

import java.time.Instant;
import java.util.Map;

import io.swagger.v3.oas.annotations.media.Schema;

/** Post every field unchanged as multipart/form-data, then the file as the last part. */
public record IntakeUploadResponse(
        @Schema(description = "Put it in the data of the item as uploadKey, within a day")
                String key,
        String url,
        Map<String, String> fields,
        Instant expiresAt) {}
