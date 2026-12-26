package com.bandup.modules.content.lesson.job;

import com.bandup.infrastructure.ai.AiRefusedException;
import com.bandup.infrastructure.ai.AiServiceAdapter;
import com.bandup.infrastructure.job.JobIds;
import com.bandup.infrastructure.storage.ObjectStorage;
import com.bandup.modules.content.lesson.entity.Lesson;
import com.bandup.modules.content.lesson.enumType.TranscriptStatus;
import com.bandup.modules.content.lesson.repository.LessonRepository;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.extern.slf4j.Slf4j;

import org.jobrunr.jobs.annotations.Job;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Duration;
import java.util.UUID;

/** Has one recording written down. No transaction is open while the AI service listens. */
@Slf4j
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class TranscriptDraftJob {
    /** The service gives up after 540 seconds and may need more to store its answer. */
    private static final Duration TIMEOUT = Duration.ofSeconds(560);

    private static final Duration LINK_TTL = Duration.ofMinutes(10);

    /** As much as an editor may type. */
    private static final int MAX_LENGTH = 20_000;

    record Input(String mediaUrl) {}

    record Draft(String text) {}

    LessonRepository lessons;
    ObjectStorage storage;
    AiServiceAdapter ai;
    TransactionTemplate transaction;

    /**
     * Names one press of the button: the same for every retry, another one for the next press. The
     * lesson must come from the database, which rounds its times.
     */
    public static UUID draftId(Lesson lesson) {
        return JobIds.stable("content.transcript-draft:" + lesson.getUpdatedAt(), lesson.getId());
    }

    /**
     * AiUnavailableException leaves this method, so JobRunr tries again, for about 50 minutes at
     * most. After that {@link TranscriptDraftTimeoutJob} gives up.
     */
    @Job(name = "Draft the transcript of lesson %0", retries = 4)
    public void run(UUID lessonId, UUID draftId, UUID actorId) {
        var lesson = lessons.findById(lessonId).filter(l -> waitsFor(l, draftId)).orElse(null);
        if (lesson == null) return;
        String text = null;
        try {
            var input =
                    new Input(storage.presignInternalRead(lesson.getMediaObjectKey(), LINK_TTL));
            text =
                    ai.post(
                                    "/internal/v1/transcript-drafts",
                                    draftId,
                                    actorId,
                                    input,
                                    Draft.class,
                                    TIMEOUT)
                            .result()
                            .text();
        } catch (AiRefusedException e) {
            log.warn("No transcript for lesson {}: {}", lessonId, e.getMessage());
        }
        finish(lessonId, draftId, text);
    }

    private void finish(UUID lessonId, UUID draftId, String text) {
        transaction.executeWithoutResult(status ->
                lessons.findLockedById(lessonId)
                        .filter(lesson -> waitsFor(lesson, draftId))
                        .ifPresent(lesson -> {
                            // Hearing nothing must not wipe out what is already there.
                            if (usable(text)) {
                                lesson.setTranscript(text);
                                lesson.edited();
                            }
                            lesson.setTranscriptStatus(
                                    usable(text) ? TranscriptStatus.IDLE : TranscriptStatus.FAILED);
                        }));
    }

    private static boolean waitsFor(Lesson lesson, UUID draftId) {
        return lesson.getTranscriptStatus() == TranscriptStatus.DRAFTING
                && draftId(lesson).equals(draftId);
    }

    private static boolean usable(String text) {
        return text != null
                && !text.isBlank()
                && text.length() <= MAX_LENGTH
                && text.indexOf('\0') < 0;
    }
}
