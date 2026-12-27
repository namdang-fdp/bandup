package com.bandup.modules.content.lesson.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.bandup.infrastructure.ai.AiGate;
import com.bandup.infrastructure.ratelimit.RateLimiter;
import com.bandup.modules.content.lesson.entity.Lesson;
import com.bandup.modules.content.lesson.enumType.TranscriptStatus;
import com.bandup.modules.content.lesson.exception.LessonError;
import com.bandup.modules.content.lesson.repository.LessonRepository;

import org.jobrunr.scheduling.JobScheduler;
import org.junit.jupiter.api.Test;
import org.springframework.transaction.TransactionStatus;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.Optional;
import java.util.UUID;
import java.util.function.Consumer;

/** The tests over HTTP always have an AI service. */
class LessonServiceImplTest {
    @Test
    void draftingNeedsAnAiService() {
        var lessons = mock(LessonRepository.class);
        var lesson = new Lesson();
        UUID id = UUID.randomUUID();
        when(lessons.findLockedById(id)).thenReturn(Optional.of(lesson));
        var transaction = mock(TransactionTemplate.class);
        doAnswer(
                        call -> {
                            call.<Consumer<TransactionStatus>>getArgument(0).accept(null);
                            return null;
                        })
                .when(transaction)
                .executeWithoutResult(any());
        var jobs = mock(JobScheduler.class);
        var service =
                new LessonServiceImpl(
                        null,
                        mock(AiGate.class),
                        lessons,
                        null,
                        mock(RateLimiter.class),
                        jobs,
                        null,
                        transaction);

        assertThatThrownBy(() -> service.draftTranscript(UUID.randomUUID(), id))
                .hasMessage(LessonError.DRAFTING_UNAVAILABLE.message());
        assertThat(lesson.getTranscriptStatus()).isEqualTo(TranscriptStatus.IDLE);
        verifyNoInteractions(jobs);
    }
}
