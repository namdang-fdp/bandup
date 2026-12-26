package com.bandup.modules.community.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.text.Normalizer;

public record EditCommentRequest(@NotBlank @Size(max = 2000) @Pattern(regexp = TEXT) String text) {
    /** Lines, but no other control characters. Possessive, so a long text cannot take long. */
    static final String TEXT = "(?:[^\\p{Cntrl}\\p{Cs}]|[\\n\\t])*+";

    public EditCommentRequest {
        text = tidy(text);
    }

    static String tidy(String text) {
        if (text == null) return null;
        String tidy = Normalizer.normalize(text, Normalizer.Form.NFC).replaceAll("\\r\\n?", "\n");
        return tidy.replaceAll("\\n{3,}", "\n\n").strip();
    }
}
