package com.bandup.modules.practice.listening.job;

import com.bandup.infrastructure.ai.AiRefusedException;
import com.bandup.infrastructure.ai.AiServiceAdapter;
import com.bandup.modules.content.api.ContentApi;
import com.bandup.modules.practice.listening.entity.ClipPreparation;
import com.bandup.modules.practice.listening.entity.SpokenText;
import com.bandup.modules.practice.listening.service.ClipService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.jobrunr.jobs.annotations.Job;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.util.List;
import java.util.UUID;

/** Gets the times, translations and sounds of one clip. No transaction is open meanwhile. */
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class ClipPreparationJob {
    public static final String KIND = "practice.clip-preparation";

    /** The service gives up after 540 seconds. */
    private static final Duration TIMEOUT = Duration.ofSeconds(560);

    /** ai-service asks who a call is for; this one is for everybody. */
    private static final UUID NOBODY = new UUID(0, 0);

    private record Input(String mediaUrl, List<SpokenText> sentences) {}

    ClipService clips;
    ContentApi content;
    AiServiceAdapter ai;

    /**
     * AiUnavailableException leaves this method, so JobRunr tries again, for about three hours. The
     * free plan of Azure takes one recording at a time, so many new clips wait for each other.
     */
    @Job(name = "Prepare clip %0", retries = 8)
    public void run(UUID clipId, UUID preparationId) {
        var work = clips.prepare(clipId, preparationId).orElse(null);
        if (work == null) return;
        var link = content.clipMediaForAi(work.sourceId(), clipId);
        if (link.isEmpty()) {
            // Without a link the source may also have been closed a moment ago. Then it can wait.
            if (!content.listeningClips(work.sourceId()).isEmpty())
                clips.giveUp(clipId, preparationId);
            return;
        }
        ClipPreparation answer;
        try {
            answer =
                    ai.post(
                                    "/internal/v1/clip-preparations",
                                    preparationId,
                                    NOBODY,
                                    new Input(link.get(), work.sentences()),
                                    ClipPreparation.class,
                                    TIMEOUT)
                            .result();
        } catch (AiRefusedException e) {
            clips.giveUp(clipId, preparationId);
            return;
        }
        clips.finish(clipId, preparationId, answer);
    }
}
