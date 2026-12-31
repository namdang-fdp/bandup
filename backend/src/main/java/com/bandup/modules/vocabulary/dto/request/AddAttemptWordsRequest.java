package com.bandup.modules.vocabulary.dto.request;

import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

public record AddAttemptWordsRequest(
        @Schema(
                        types = {"string", "null"},
                        description =
                                "One word of the shared deck of a part. Left out, it means the words I saved in an attempt from before they became cards")
                UUID cardId) {}
