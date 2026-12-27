package com.bandup.modules.practice.speaking.dto.response;

import io.swagger.v3.oas.annotations.media.Schema;

@Schema(name = "SpeakingVoice")
public record VoiceResponse(
        @Schema(example = "en-GB-SoniaNeural") String code,
        @Schema(example = "Sonia") String name,
        @Schema(description = "The accent", example = "en-GB") String locale,
        Gender gender) {

    @Schema(name = "SpeakingVoiceGender")
    public enum Gender {
        FEMALE,
        MALE
    }
}
