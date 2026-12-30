package com.bandup.modules.practice.speaking.dto.response;

import com.bandup.modules.practice.speaking.enumType.QueueState;

import java.time.Instant;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

@Schema(description = "My turn in the queue of the speaking room")
public record SpeakingQueueResponse(
        UUID sessionId,
        @Schema(
                        types = {"string", "null"},
                        description = "The mock exam that this session belongs to")
                UUID examId,
        @Schema(description = "CALLED: a place is kept, ask for a ticket") QueueState state,
        @Schema(description = "1 is next. 0 when called") int place,
        @Schema(description = "Rough wait: 1, or a multiple of 5. 0 when called") int minutes,
        @Schema(description = "What the plan and the pass are worth") int headStartMinutes,
        boolean passUsed,
        @Schema(description = "Fast passes the learner can still use") int passesLeft,
        @Schema(
                        types = {"string", "null"},
                        description = "When the place goes to somebody else")
                Instant calledUntil,
        @Schema(description = "How often a call went unanswered. The second time ends the session")
                int missed) {}
