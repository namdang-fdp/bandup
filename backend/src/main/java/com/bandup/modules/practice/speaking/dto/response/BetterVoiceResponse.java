package com.bandup.modules.practice.speaking.dto.response;

import io.swagger.v3.oas.annotations.media.Schema;

public record BetterVoiceResponse(
        @Schema(description = "MP3. Signed; works for one hour") String url) {}
