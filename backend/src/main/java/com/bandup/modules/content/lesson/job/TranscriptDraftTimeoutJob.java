package com.bandup.modules.content.lesson.job;

import com.bandup.modules.content.lesson.enumType.TranscriptStatus;
import com.bandup.modules.content.lesson.repository.LessonRepository;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.jobrunr.jobs.annotations.Job;
import org.jobrunr.jobs.annotations.Recurring;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;

/** Ends drafts that never got an answer, so the lesson can be edited or drafted again. */
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class TranscriptDraftTimeoutJob {
    /** Longer than five calls of 560 seconds and the pauses between them. */
    private static final Duration MAX_AGE = Duration.ofHours(1);

    LessonRepository lessons;

    @Recurring(id = "content.end-hanging-transcript-drafts", interval = "PT5M")
    @Job(name = "End hanging transcript drafts")
    @Transactional
    public void end() {
        var before = Instant.now().minus(MAX_AGE);
        for (var id : lessons.findIdsDraftingSince(before))
            lessons.findLockedById(id)
                    // An answer may have come between the two reads.
                    .filter(lesson ->
                            lesson.getTranscriptStatus() == TranscriptStatus.DRAFTING
                                    && lesson.getUpdatedAt().isBefore(before))
                    .ifPresent(lesson -> lesson.setTranscriptStatus(TranscriptStatus.FAILED));
    }
}
