package com.bandup.modules.practice.listening.service;

import com.bandup.modules.practice.listening.dto.request.ListClipsRequest;
import com.bandup.modules.practice.listening.dto.request.SentenceDictationRequest;
import com.bandup.modules.practice.listening.dto.response.ClipDetailResponse;
import com.bandup.modules.practice.listening.dto.response.ClipResponse;
import com.bandup.modules.practice.listening.dto.response.OpenSentenceResponse;
import com.bandup.modules.practice.listening.dto.response.SentenceDictationResponse;
import com.bandup.modules.practice.listening.dto.response.SentenceShadowingResponse;

import org.springframework.data.domain.Page;

import java.io.IOException;
import java.io.InputStream;
import java.util.UUID;

/** Practising clips sentence by sentence. The first sentence is 0. */
public interface ListeningService {
    Page<ClipResponse> list(UUID actorId, ListClipsRequest request);

    ClipDetailResponse get(UUID actorId, UUID clipId);

    OpenSentenceResponse open(UUID actorId, UUID clipId, int index);

    SentenceDictationResponse dictation(
            UUID actorId, UUID clipId, int index, SentenceDictationRequest request);

    /** Reads no more of the recording than the longest one allowed. */
    SentenceShadowingResponse shadowing(UUID actorId, UUID clipId, int index, InputStream recording)
            throws IOException;
}
