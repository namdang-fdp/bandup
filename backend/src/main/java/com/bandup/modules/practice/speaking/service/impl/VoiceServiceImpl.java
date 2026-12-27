package com.bandup.modules.practice.speaking.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.infrastructure.ai.AiRefusedException;
import com.bandup.infrastructure.ai.AiServiceAdapter;
import com.bandup.infrastructure.ai.AiUnavailableException;
import com.bandup.infrastructure.job.JobIds;
import com.bandup.infrastructure.ratelimit.RateLimit;
import com.bandup.infrastructure.ratelimit.RateLimiter;
import com.bandup.infrastructure.storage.ObjectStorage;
import com.bandup.modules.practice.speaking.dto.response.VoiceResponse;
import com.bandup.modules.practice.speaking.dto.response.VoiceSampleResponse;
import com.bandup.modules.practice.speaking.entity.VoiceSample;
import com.bandup.modules.practice.speaking.exception.SpeakingError;
import com.bandup.modules.practice.speaking.policy.VoicePolicy;
import com.bandup.modules.practice.speaking.repository.VoiceSampleRepository;
import com.bandup.modules.practice.speaking.service.VoiceService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.experimental.NonFinal;
import lombok.extern.slf4j.Slf4j;

import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class VoiceServiceImpl implements VoiceService {
    /** New sentence, new number: the files of the old one are not used any more. */
    private static final String KIND = "speaking-voice-1";

    private static final RateLimit SAMPLES = new RateLimit("speaking-voice-sample", 10, 60);
    private static final Duration LIST_AGE = Duration.ofHours(6);
    private static final Duration RETRY_AGE = Duration.ofMinutes(1);
    private static final Duration LINK_TTL = Duration.ofHours(1);

    /** Longer than the work of ai-service. */
    private static final Duration SAMPLE_TIMEOUT = Duration.ofSeconds(50);

    private record Known(List<VoiceResponse> voices, Instant until) {}

    /**
     * What ai-service reads and answers. Contract: ai-service/tests/contract/speaking-voices.json.
     */
    private record Order(String voice, String uploadUrl) {}

    private record Made(int sizeBytes) {}

    VoiceSampleRepository samples;
    AiServiceAdapter ai;
    ObjectStorage storage;
    RateLimiter limiter;

    @NonFinal volatile Known known = new Known(VoicePolicy.KNOWN, Instant.MIN);

    @Override
    public List<VoiceResponse> list() {
        var now = known;
        if (now.until().isAfter(Instant.now())) return now.voices();
        try {
            var voices = ai.list("/internal/v1/voices", VoiceResponse.class);
            now = new Known(voices.isEmpty() ? now.voices() : voices, Instant.now().plus(LIST_AGE));
        } catch (AiUnavailableException e) {
            log.warn("The list of voices did not arrive: {}", e.getMessage());
            now = new Known(now.voices(), Instant.now().plus(RETRY_AGE));
        }
        known = now;
        return now.voices();
    }

    @Override
    public void require(String voice) {
        if (list().stream().noneMatch(item -> item.code().equals(voice)))
            throw new ApiException(CommonError.INVALID_REQUEST, null);
    }

    // Not @Transactional: Azure and storage must not hold a DB connection.
    @Override
    public VoiceSampleResponse sample(UUID actorId, String voice) {
        if (list().stream().noneMatch(item -> item.code().equals(voice)))
            throw new ApiException(CommonError.NOT_FOUND, null);
        String key =
                samples.findById(voice)
                        .map(VoiceSample::getObjectKey)
                        .orElseGet(() -> make(actorId, voice));
        return new VoiceSampleResponse(storage.presignRead(key, LINK_TTL));
    }

    /** Two at once make the same file twice, which costs less than a lock. */
    private String make(UUID actorId, String voice) {
        limiter.check(SAMPLES, actorId);
        String key =
                ObjectStorage.keyOf(
                        "speaking-voice",
                        UUID.nameUUIDFromBytes(
                                (KIND + ":" + voice).getBytes(StandardCharsets.UTF_8)));
        try {
            ai.post(
                    "/internal/v1/voice-samples",
                    JobIds.stable(KIND + ":" + voice, actorId),
                    actorId,
                    new Order(
                            voice,
                            storage.presignInternalWrite(key, SAMPLE_TIMEOUT.plusMinutes(1))),
                    Made.class,
                    SAMPLE_TIMEOUT);
        } catch (AiUnavailableException | AiRefusedException e) {
            log.warn("No sample of {}: {}", voice, e.getMessage());
            throw new ApiException(SpeakingError.SPEAKING_UNAVAILABLE, null);
        }
        samples.save(new VoiceSample(voice, key, Instant.now()));
        return key;
    }
}
