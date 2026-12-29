package com.bandup.modules.content.catalog.dto.request;

import com.bandup.modules.content.catalog.enumType.TestTopic;

import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import io.swagger.v3.oas.annotations.media.Schema;

/** Both are written as sent: what is left out is cleared. */
public record UpdatePartRequest(
        @Size(max = 200)
                @Pattern(regexp = "[^\\p{Cntrl}\\p{Cs}]*")
                @Schema(types = {"string", "null"})
                String title,
        @Schema(types = {"string", "null"}) TestTopic topic) {
    public UpdatePartRequest {
        title = title == null || title.isBlank() ? null : title.strip();
    }
}
