package com.bandup.modules.analytics.dto.request;

import com.bandup.modules.analytics.enumType.EventType;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import com.fasterxml.jackson.annotation.JsonInclude;
import io.swagger.v3.oas.annotations.media.Schema;

/** What a learner did in one attempt. */
public record RecordEventsRequest(
        @NotNull UUID attemptId, @NotEmpty @Size(max = 100) List<@NotNull @Valid Event> events) {
    /** Postgres stores neither NUL nor half a surrogate pair. */
    private static final String TEXT = "[^\\x00\\p{Cs}]*";

    @Schema(name = "AttemptEventRequest")
    public record Event(
            @NotNull
                    @Schema(
                            description =
                                    "UUID v7 made by the client and kept when the event is sent again, so it counts once")
                    UUID id,
            @NotNull EventType type,
            @NotNull @Min(1) @Max(1) @Schema(description = "Version of this shape")
                    Integer schemaVersion,
            @NotNull @Schema(description = "One visit of the attempt page") UUID sessionId,
            @NotNull
                    @PositiveOrZero
                    @Schema(
                            description =
                                    "Place in the session, from 0. A gap means events were lost")
                    Integer seq,
            @NotNull @PositiveOrZero @Schema(description = "Time since the session began")
                    Long elapsedMs,
            @NotNull Instant clientTs,
            UUID sectionId,
            UUID questionId,
            @NotNull @Valid Payload payload) {}

    /** Only the fields of the type are filled in. */
    @Schema(name = "AttemptEventPayload")
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Payload(
            @Size(max = 20)
                    @Pattern(regexp = TEXT)
                    @Schema(description = "ATTEMPT_OPEN: phone, tablet or desktop")
                    String device,
            @PositiveOrZero Integer screenWidth,
            @PositiveOrZero Integer screenHeight,
            @PositiveOrZero Integer viewportWidth,
            @PositiveOrZero Integer viewportHeight,
            @Size(max = 20) @Pattern(regexp = TEXT) String locale,
            @Size(max = 100) @Pattern(regexp = TEXT) String appVersion,
            @Size(max = 10)
                    @Pattern(regexp = TEXT)
                    @Schema(description = "QUESTION_VIEW: FOCUS or BAR")
                    String via,
            @Valid @Schema(description = "ANSWER_CHANGE") Given from,
            @Valid @Schema(description = "ANSWER_CHANGE") Given to,
            @Schema(description = "QUESTION_FLAG") Boolean on,
            @Schema(description = "AUDIO_*") UUID mediaId,
            @PositiveOrZero @DecimalMax("1000000") @Schema(description = "AUDIO_*: seconds")
                    Double at,
            @PositiveOrZero @DecimalMax("1000000") @Schema(description = "AUDIO_SEEK: seconds")
                    Double seekTo,
            @PositiveOrZero @DecimalMax("16") @Schema(description = "AUDIO_RATE") Double rate,
            @Size(max = 20_000) @Pattern(regexp = TEXT) @Schema(description = "WRITING_DRAFT")
                    String text,
            @PositiveOrZero @Schema(description = "WRITING_PAUSE") Long ms) {}

    @Schema(name = "AttemptEventAnswer")
    public record Given(
            @NotNull @Size(max = 12)
                    List<@NotNull @Size(max = 1000) @Pattern(regexp = TEXT) String> choices,
            @NotNull @Size(max = 20_000) @Pattern(regexp = TEXT) String text) {}
}
