package com.bandup.modules.practice.speaking.dto.request;

import io.swagger.v3.oas.annotations.media.Schema;

public record JoinQueueRequest(
        @Schema(
                        description =
                                "Uses a fast pass, if the learner really has to wait. Again while"
                                        + " waiting adds one, and at most one counts.")
                boolean usePass) {}
