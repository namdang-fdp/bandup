package com.bandup.modules.practice.speaking.service;

import com.bandup.modules.practice.speaking.dto.response.BetterVoiceResponse;
import com.bandup.modules.practice.speaking.dto.response.SpeakingTriesResponse;
import com.bandup.modules.practice.speaking.dto.response.SpeakingTryUploadResponse;
import com.bandup.modules.practice.speaking.entity.HeardTry;
import com.bandup.modules.practice.speaking.entity.SpeakingTryWork;

import java.util.Optional;
import java.util.UUID;

/**
 * What a learner does with single answers of a graded session: say one again, and hear the better
 * version. Neither takes a use or changes a score. Sessions of others do not exist: NOT_FOUND.
 */
public interface SpeakingAnswerService {
    SpeakingTriesResponse tries(UUID actorId, UUID sessionId);

    /** Asked before the learner speaks, so that nobody records what cannot be heard. */
    SpeakingTryUploadResponse upload(UUID actorId, UUID sessionId, int turn);

    /** Sending twice, or from two tabs at once, makes one try. */
    SpeakingTriesResponse.Try send(UUID actorId, UUID sessionId, int turn, String uploadKey);

    /** Has it read aloud the first time, and keeps the file. */
    BetterVoiceResponse betterVoice(UUID actorId, UUID sessionId, int turn);

    void enqueue(UUID tryId);

    /** Empty when it is no longer waiting. */
    Optional<SpeakingTryWork> prepare(UUID tryId);

    /** Stores what was heard, unless it is too late. */
    void succeed(UUID tryId, String model, HeardTry heard);

    /** The try does not count, and its recording is deleted soon. */
    void fail(UUID tryId, String reason);

    /** Deletes what was recorded for these tries. The words stay. */
    void deleteRecordings(UUID sessionId);
}
