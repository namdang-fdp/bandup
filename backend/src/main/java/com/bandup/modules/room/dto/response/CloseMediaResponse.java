package com.bandup.modules.room.dto.response;

import io.swagger.v3.oas.annotations.media.Schema;

public record CloseMediaResponse(
        @Schema(
                        description =
                                "The answer to the offer, or null when the server had closed all of it",
                        types = {"string", "null"})
                String sdp) {}
