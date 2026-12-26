package com.bandup.modules.practice.speaking.service;

import com.bandup.modules.practice.speaking.dto.response.VoiceResponse;
import com.bandup.modules.practice.speaking.dto.response.VoiceSampleResponse;

import java.util.List;
import java.util.UUID;

/** The voices of the speaking room. They come from Azure, which adds and retires some. */
public interface VoiceService {
    /** Never empty: without Azure, the few that are always there. */
    List<VoiceResponse> list();

    /** INVALID_REQUEST for a voice that is not in the list. */
    void require(String voice);

    /** Made at the first request, then the same file for everybody. */
    VoiceSampleResponse sample(UUID actorId, String voice);
}
