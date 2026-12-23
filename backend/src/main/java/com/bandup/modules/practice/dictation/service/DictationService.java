package com.bandup.modules.practice.dictation.service;

import com.bandup.modules.practice.dictation.dto.request.DictationRequest;
import com.bandup.modules.practice.dictation.dto.response.DictationCheckResponse;
import com.bandup.modules.practice.dictation.dto.response.DictationClipResponse;
import com.bandup.modules.practice.dictation.dto.response.DictationDetailResponse;

import java.util.List;
import java.util.UUID;

/** Writing down the listening audio of a published test. It never touches exam scores. */
public interface DictationService {
    List<DictationClipResponse> clips(UUID actorId, UUID testId);

    DictationDetailResponse clip(UUID actorId, UUID testId, UUID clipId);

    /** Keeps the try, replacing the one before. */
    DictationCheckResponse check(
            UUID actorId, UUID testId, UUID clipId, int index, DictationRequest request);
}
