package com.bandup.modules.control.dto.request;

import jakarta.validation.constraints.Future;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.Instant;

public record AnnounceRequest(
        @NotBlank @Size(max = 300) String text,
        @Size(max = 300) String textEn,
        @Future Instant endsAt) {}
