package com.bandup.modules.community.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.text.Normalizer;

public record SaveTagRequest(
        @NotBlank @Size(max = 40) @Pattern(regexp = "[^\\p{Cntrl}\\p{Cs}]*") String name) {
    public SaveTagRequest {
        name = name == null ? null : Normalizer.normalize(name.strip(), Normalizer.Form.NFC);
    }
}
