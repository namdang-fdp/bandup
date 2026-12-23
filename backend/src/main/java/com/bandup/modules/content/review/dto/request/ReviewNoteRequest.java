package com.bandup.modules.content.review.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** Tells the author why. */
public record ReviewNoteRequest(
        @NotBlank @Size(max = 1000) @Pattern(regexp = "[^\\x00\\p{Cs}]*") String note) {
    public ReviewNoteRequest {
        note = note == null ? null : note.strip();
    }
}
