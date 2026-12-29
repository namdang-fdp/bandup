package com.bandup.modules.practice.listening.job;

import com.bandup.infrastructure.ai.AiRefusedException;
import com.bandup.infrastructure.ai.AiServiceAdapter;
import com.bandup.modules.practice.listening.entity.ClipTranslation;
import com.bandup.modules.practice.listening.entity.TranslationWork;
import com.bandup.modules.practice.listening.service.ClipService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.jobrunr.jobs.annotations.Job;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.util.List;
import java.util.UUID;

/** Translates the sentences of one clip that have no translation. No transaction is open. */
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class ClipTranslationJob {
    public static final String KIND = "practice.clip-translation";

    /** The service gives up after 100 seconds. */
    private static final Duration TIMEOUT = Duration.ofSeconds(120);

    /** ai-service asks who a call is for; this one is for everybody. */
    private static final UUID NOBODY = new UUID(0, 0);

    private record Input(List<String> sentences) {}

    ClipService clips;
    AiServiceAdapter ai;

    /**
     * One round. AiUnavailableException leaves this method, so JobRunr goes on with the rest later
     * and the round does not count. ai-service stops paying for a request after 6 calls and then
     * refuses it, so every round ends.
     */
    @Job(name = "Translate clip %0", retries = 8)
    public void run(UUID clipId, UUID preparationId, int tries) {
        for (var work : clips.untranslated(clipId, preparationId, tries)) {
            ClipTranslation answer;
            try {
                answer = ask(work);
            } catch (AiRefusedException e) {
                continue;
            }
            if (!answer.fits(work.texts().size())) continue;
            if (!clips.translated(clipId, preparationId, work, answer)) return;
        }
        clips.endRound(clipId, preparationId, tries);
    }

    private ClipTranslation ask(TranslationWork work) {
        return ai.post(
                        "/internal/v1/clip-translations",
                        work.requestId(),
                        NOBODY,
                        new Input(work.texts()),
                        ClipTranslation.class,
                        TIMEOUT)
                .result();
    }
}
