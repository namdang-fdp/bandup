package com.bandup.modules.content.review.entity;

import com.bandup.modules.content.catalog.enumType.TestStatus;
import com.bandup.modules.content.review.enumType.FlagReason;

import java.time.Instant;
import java.util.UUID;

/** An open report with what reviewers need to know about its test. */
public record OpenFlag(
        UUID id,
        UUID testId,
        String testTitle,
        TestStatus testStatus,
        UUID testCreatedBy,
        UUID questionId,
        String partCode,
        Integer questionNumber,
        FlagReason reason,
        String note,
        UUID intakeItemId,
        boolean replaced,
        Instant createdAt) {}
