package com.bandup.modules.practice.speaking.dto.response;

import io.swagger.v3.oas.annotations.media.Schema;

@Schema(name = "SpeakingVoiceSample")
public record VoiceSampleResponse(
        @Schema(description = "An MP3 file. Signed; works for one hour") String url) {}
