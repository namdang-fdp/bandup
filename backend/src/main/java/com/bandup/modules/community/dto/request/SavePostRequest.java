package com.bandup.modules.community.dto.request;

import com.bandup.modules.community.dto.response.RichNodeResponse;
import com.bandup.modules.community.enumType.PostVisibility;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import org.hibernate.validator.constraints.UniqueElements;

import tools.jackson.databind.JsonNode;

import java.text.Normalizer;
import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

public record SavePostRequest(
        @Schema(description = "May be empty in a draft")
                @NotNull
                @Size(max = 150)
                @Pattern(regexp = "[^\\p{Cntrl}\\p{Cs}]*")
                String title,
        @Schema(
                        implementation = RichNodeResponse.class,
                        description =
                                "The whole article as a tree of nodes. Anything that is not allowed refuses the request with CONTENT_REFUSED.")
                @NotNull
                JsonNode content,
        @NotNull @Size(max = 5) @UniqueElements List<@NotNull UUID> tagIds,
        @Schema(description = "A picture of this article; leave out for none") UUID coverImageId,
        @Schema(description = "ONLY_ME takes a public article back at once") @NotNull
                PostVisibility visibility) {
    public SavePostRequest {
        // Some keyboards send a letter and its accent apart.
        title = title == null ? null : Normalizer.normalize(title.strip(), Normalizer.Form.NFC);
    }
}
