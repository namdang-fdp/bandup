package com.bandup.modules.vocabulary.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.List;

public record LookUpTermsRequest(
        @NotEmpty @Size(max = 500)
                List<@NotBlank @Size(max = 200) @Pattern(regexp = VocabItemRequest.TEXT) String>
                        terms) {
    public LookUpTermsRequest {
        terms = terms == null ? null : terms.stream().map(VocabItemRequest::strip).toList();
    }
}
