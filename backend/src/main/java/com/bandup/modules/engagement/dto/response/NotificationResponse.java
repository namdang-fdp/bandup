package com.bandup.modules.engagement.dto.response;

import com.bandup.modules.engagement.enumType.NotificationType;

import java.time.Instant;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

public record NotificationResponse(
        UUID id,
        NotificationType type,
        Instant occurredAt,
        boolean read,
        @Schema(
                        types = {"string", "null"},
                        description = "The test it is about; it may be gone by now")
                UUID testId,
        @Schema(
                        types = {"string", "null"},
                        description = "Title of the test or the package at that time")
                String title,
        @Schema(
                        types = {"string", "null"},
                        description = "What the reviewer wrote")
                String note,
        @Schema(
                        types = {"string", "null"},
                        description = "The package it is about")
                UUID packageId,
        @Schema(
                        types = {"integer", "null"},
                        description = "How many items of the package")
                Integer itemCount,
        @Schema(
                        types = {"string", "null"},
                        description = "The plan that ends")
                String planName,
        @Schema(
                        types = {"string", "null"},
                        description = "When the plan ends")
                Instant endsAt) {}
