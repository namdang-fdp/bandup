package com.bandup.modules.practice.event.listener;

import com.bandup.modules.content.event.SourcesErasedEvent;
import com.bandup.modules.practice.attempt.service.AttemptService;
import com.bandup.modules.practice.attempt.service.PlacementService;
import com.bandup.modules.practice.listening.service.ClipService;
import com.bandup.modules.practice.mockexam.service.MockExamService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.modulith.events.ApplicationModuleListener;
import org.springframework.stereotype.Component;

/**
 * Whoever made these tests and lessons deleted their account. What learners did there stays, the
 * copies of the content go. May run twice for one event.
 */
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class SourcesErasedListener {
    AttemptService attempts;
    MockExamService exams;
    PlacementService placement;
    ClipService clips;

    @ApplicationModuleListener
    void on(SourcesErasedEvent event) {
        attempts.abandonOn(event.sourceIds());
        exams.stopOn(event.sourceIds());
        placement.withdraw(event.sourceIds());
        clips.empty(event.sourceIds());
    }
}
