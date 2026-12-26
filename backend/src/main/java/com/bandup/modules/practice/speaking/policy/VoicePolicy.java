package com.bandup.modules.practice.speaking.policy;

import java.util.List;

/**
 * The voices an examiner can have. Neural voices of Azure in the accents of the two exams; HD
 * voices have another price.
 */
public final class VoicePolicy {
    public static final List<String> VOICES =
            List.of(
                    "en-US-JennyNeural",
                    "en-US-GuyNeural",
                    "en-GB-SoniaNeural",
                    "en-GB-RyanNeural",
                    "en-AU-NatashaNeural",
                    "en-AU-WilliamNeural");

    /** For a room without a face. */
    public static final String DEFAULT = VOICES.getFirst();

    private VoicePolicy() {}
}
