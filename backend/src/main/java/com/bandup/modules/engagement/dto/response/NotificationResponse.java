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
                        description = "The article it is about; it may be gone by now")
                UUID postId,
        @Schema(
                        types = {"string", "null"},
                        description = "The deck it is about; it may be gone by now")
                UUID deckId,
        @Schema(
                        types = {"string", "null"},
                        description = "Address of the article, when it was public at that time")
                String postSlug,
        @Schema(
                        types = {"string", "null"},
                        description =
                                "Title of the test, the article, the deck, the package or the study time, at that time")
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
                        description = "When the plan or the invitation ends")
                Instant endsAt,
        @Schema(
                        types = {"string", "null"},
                        description = "The study room it is about; it may be closed by now")
                UUID roomId,
        @Schema(
                        types = {"string", "null"},
                        description = "Name of the room at that time")
                String roomName,
        @Schema(
                        types = {"string", "null"},
                        description = "Who invited to the room")
                String personName,
        @Schema(
                        types = {"string", "null"},
                        description = "When the study time starts")
                Instant startsAt,
        @Schema(description = "How many comments it stands for, 1 for everything else")
                int amount) {}
