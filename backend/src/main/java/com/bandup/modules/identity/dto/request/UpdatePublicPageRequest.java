package com.bandup.modules.identity.dto.request;

import com.bandup.modules.identity.policy.HandlePolicy;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.Locale;

import io.swagger.v3.oas.annotations.media.Schema;

/** Replaces both fields. Whether others see the page has its own request. */
public record UpdatePublicPageRequest(
        @NotNull
                @Pattern(regexp = HandlePolicy.FORMAT)
                @Schema(
                        description =
                                "3 to 30 of a-z and 0-9, with single hyphens in between. Capitals become small.",
                        example = "minh-anh")
                String handle,
        @Size(max = 160)
                @Pattern(regexp = "\\P{Cntrl}*")
                @Schema(
                        types = {"string", "null"},
                        description = "One paragraph of plain text")
                String bio) {
    public UpdatePublicPageRequest {
        handle = handle == null ? null : handle.strip().toLowerCase(Locale.ROOT);
        bio = bio == null || bio.isBlank() ? null : bio.strip();
    }
}
