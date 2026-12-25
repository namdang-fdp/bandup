package com.bandup.modules.community.dto.request;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.text.Normalizer;

import io.swagger.v3.oas.annotations.Parameter;

/** Query string of the learner search. */
public record SearchLearnersRequest(
        @Parameter(description = "Beginning of an address or of a word in a name, in any case")
                @NotNull
                @Size(min = 3, max = 128)
                @Pattern(regexp = "\\P{Cntrl}*")
                String q) {
    public SearchLearnersRequest {
        // Some keyboards send a letter and its accent apart.
        q = q == null ? null : Normalizer.normalize(q.strip(), Normalizer.Form.NFC);
    }
}
