package com.bandup.modules.identity.dto.response;

import com.bandup.modules.identity.enumType.OnboardingMark;
import com.bandup.modules.identity.enumType.TargetExam;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;

public record ProfileResponse(
        String displayName,
        @Schema(types = {"string", "null"}) TargetExam targetExam,
        @Schema(types = {"string", "null"}) String targetLevel,
        @Schema(types = {"string", "null"}) LocalDate examDate,
        @Schema(
                        types = {"string", "null"},
                        description = "Null until the user picks one; keep the browser's locale.")
                String uiLocale,
        String explanationLocale,
        String timezone,
        Instant joinedAt,
        @Schema(
                        types = {"string", "null"},
                        description = "Works for one hour; null without a picture")
                String avatarUrl,
        @Schema(
                        types = {"string", "null"},
                        description = "Works for one hour; null without a cover")
                String coverUrl,
        @Schema(types = {"string", "null"}) String bio,
        @Schema(
                        types = {"string", "null"},
                        description = "The address of the public page; null until one is picked")
                String handle,
        @Schema(
                        types = {"string", "null"},
                        description = "Null when the handle can change now")
                Instant handleChangeableAt,
        @Schema(description = "Whether other learners see the public page") boolean visible,
        @Schema(
                        description =
                                "Steps of the first visit that are done or skipped, and features that were introduced")
                List<OnboardingMark> onboarding) {}
