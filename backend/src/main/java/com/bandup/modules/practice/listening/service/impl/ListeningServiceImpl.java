package com.bandup.modules.practice.listening.service.impl;

import com.bandup.modules.practice.listening.dto.request.ListClipsRequest;
import com.bandup.modules.practice.listening.dto.request.SentenceDictationRequest;
import com.bandup.modules.practice.listening.dto.response.ClipDetailResponse;
import com.bandup.modules.practice.listening.dto.response.ClipResponse;
import com.bandup.modules.practice.listening.dto.response.OpenSentenceResponse;
import com.bandup.modules.practice.listening.dto.response.SentenceDictationResponse;
import com.bandup.modules.practice.listening.dto.response.SentenceShadowingResponse;
import com.bandup.modules.practice.listening.service.ListeningService;

import org.springframework.data.domain.Page;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.io.InputStream;
import java.util.UUID;

/** Only the contract so far: BAND-88 fills this in. */
@Service
public class ListeningServiceImpl implements ListeningService {
    @Override
    public Page<ClipResponse> list(UUID actorId, ListClipsRequest request) {
        throw new UnsupportedOperationException();
    }

    @Override
    public ClipDetailResponse get(UUID actorId, UUID clipId) {
        throw new UnsupportedOperationException();
    }

    @Override
    public OpenSentenceResponse open(UUID actorId, UUID clipId, int index) {
        throw new UnsupportedOperationException();
    }

    @Override
    public SentenceDictationResponse dictation(
            UUID actorId, UUID clipId, int index, SentenceDictationRequest request) {
        throw new UnsupportedOperationException();
    }

    @Override
    public SentenceShadowingResponse shadowing(
            UUID actorId, UUID clipId, int index, InputStream recording) throws IOException {
        throw new UnsupportedOperationException();
    }
}
