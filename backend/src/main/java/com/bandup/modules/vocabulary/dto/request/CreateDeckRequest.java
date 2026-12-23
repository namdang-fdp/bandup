package com.bandup.modules.vocabulary.dto.request;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.List;

public record CreateDeckRequest(
        @NotBlank @Size(max = 200) @Pattern(regexp = VocabItemRequest.TEXT) String title,
        @Size(max = 1000) @Pattern(regexp = VocabItemRequest.TEXT) String description,
        @Size(max = 500) List<@NotNull @Valid VocabItemRequest> items) {
    public CreateDeckRequest {
        title = VocabItemRequest.strip(title);
        description = VocabItemRequest.strip(description);
        items = items == null ? List.of() : items;
    }
}
