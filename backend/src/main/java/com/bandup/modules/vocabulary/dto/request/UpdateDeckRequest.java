package com.bandup.modules.vocabulary.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record UpdateDeckRequest(
        @NotBlank @Size(max = 200) @Pattern(regexp = VocabItemRequest.TEXT) String title,
        @Size(max = 1000) @Pattern(regexp = VocabItemRequest.TEXT) String description) {
    public UpdateDeckRequest {
        title = VocabItemRequest.strip(title);
        description = VocabItemRequest.strip(description);
    }
}
