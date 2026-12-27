package com.bandup.modules.practice.speaking.policy;

import static com.bandup.modules.practice.speaking.dto.response.VoiceResponse.Gender.FEMALE;
import static com.bandup.modules.practice.speaking.dto.response.VoiceResponse.Gender.MALE;

import com.bandup.modules.practice.speaking.dto.response.VoiceResponse;

import java.util.List;

/** The voices that are there even when Azure cannot be asked for its list. */
public final class VoicePolicy {
    public static final List<VoiceResponse> KNOWN =
            List.of(
                    new VoiceResponse("en-US-JennyNeural", "Jenny", "en-US", FEMALE),
                    new VoiceResponse("en-US-GuyNeural", "Guy", "en-US", MALE),
                    new VoiceResponse("en-GB-SoniaNeural", "Sonia", "en-GB", FEMALE),
                    new VoiceResponse("en-GB-RyanNeural", "Ryan", "en-GB", MALE),
                    new VoiceResponse("en-AU-NatashaNeural", "Natasha", "en-AU", FEMALE));

    /** For who chose nothing. */
    public static final String DEFAULT = KNOWN.getFirst().code();

    private VoicePolicy() {}
}
