package com.bandup.modules.engagement.event.listener;

import com.bandup.modules.engagement.enumType.ActivitySource;
import com.bandup.modules.engagement.policy.ActivityPolicy;
import com.bandup.modules.engagement.policy.XpPolicy;
import com.bandup.modules.engagement.service.ActivityService;
import com.bandup.modules.engagement.service.ActivityService.Piece;
import com.bandup.modules.practice.api.PracticeApi;
import com.bandup.modules.practice.event.AttemptSubmittedEvent;
import com.bandup.modules.practice.event.SentencePracticedEvent;
import com.bandup.modules.vocabulary.event.WordsReviewedEvent;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.modulith.events.ApplicationModuleListener;
import org.springframework.stereotype.Component;

import java.util.List;

/** Everything that counts as studying. Each handler may run twice for one event. */
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class StudyListener {
    ActivityService activities;
    PracticeApi practice;

    @ApplicationModuleListener
    void on(WordsReviewedEvent event) {
        activities.record(
                ActivitySource.WORDS,
                event.id(),
                event.userId(),
                event.answers().stream()
                        .map(answer ->
                                new Piece(
                                        answer.answeredAt(),
                                        ActivityPolicy.word(answer.durationMs()),
                                        1,
                                        answer.itemId().toString(),
                                        XpPolicy.WORD))
                        .toList());
    }

    @ApplicationModuleListener
    void on(SentencePracticedEvent event) {
        activities.record(
                ActivitySource.SENTENCE,
                event.id(),
                event.userId(),
                List.of(
                        new Piece(
                                event.practicedAt(),
                                ActivityPolicy.sentence(event.durationMs()),
                                1,
                                "%s:%d:%s"
                                        .formatted(event.clipId(), event.sentence(), event.mode()),
                                XpPolicy.SENTENCE)));
    }

    @ApplicationModuleListener
    void on(AttemptSubmittedEvent event) {
        var attempt = practice.attempt(event.attemptId());
        int answered = ActivityPolicy.answered(attempt);
        // Handing in an empty paper is not studying.
        if (answered == 0) return;
        activities.record(
                ActivitySource.ATTEMPT,
                event.attemptId(),
                event.userId(),
                List.of(
                        new Piece(
                                event.submittedAt(),
                                ActivityPolicy.attemptSeconds(attempt) * 1000L,
                                answered,
                                attempt.testId().toString(),
                                XpPolicy.attempt(attempt))));
    }
}
