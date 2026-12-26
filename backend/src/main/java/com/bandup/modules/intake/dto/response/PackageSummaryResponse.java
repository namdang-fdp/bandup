package com.bandup.modules.intake.dto.response;

import java.time.Instant;
import java.util.UUID;

public record PackageSummaryResponse(
        UUID id,
        String type,
        String title,
        String senderRef,
        boolean submit,
        Instant createdAt,
        int total,
        int pending,
        int rejected) {}
