package com.bandup.modules.practice.listening.dto.response;

import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;

/** An estimate by a machine, never an exam score. */
public record SentenceShadowingResponse(
        @Schema(
                        description =
                                "False: no speech in the recording. Then nothing is saved, every score is null and words is empty")
                boolean heard,
        @Schema(
                        types = {"integer", "null"},
                        description = "0 to 100")
                Integer score,
        @Schema(
                        types = {"integer", "null"},
                        description = "My best result for this sentence; null without any")
                Integer bestScore,
        @Schema(
                        types = {"integer", "null"},
                        description = "0 to 100")
                Integer accuracy,
        @Schema(
                        types = {"integer", "null"},
                        description = "0 to 100")
                Integer fluency,
        @Schema(
                        types = {"integer", "null"},
                        description = "0 to 100")
                Integer completeness,
        @Schema(
                        types = {"integer", "null"},
                        description = "Rhythm and intonation, 0 to 100")
                Integer prosody,
        List<SpokenWordResponse> words,
        @Schema(
                        types = {"object", "null"},
                        description =
                                "The one sound to work on first; null when nothing stands out")
                SoundToFixResponse soundToFix) {}
