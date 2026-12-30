package com.bandup.modules.practice.event.listener;

import com.bandup.modules.practice.event.ExaminerUploadedEvent;
import com.bandup.modules.practice.event.SpeakingAnswersRequestedEvent;
import com.bandup.modules.practice.event.SpeakingFinishedEvent;
import com.bandup.modules.practice.event.SpeakingGradingRequestedEvent;
import com.bandup.modules.practice.event.SpeakingTryRequestedEvent;
import com.bandup.modules.practice.mockexam.service.ExamSpeakingService;
import com.bandup.modules.practice.speaking.service.ExaminerService;
import com.bandup.modules.practice.speaking.service.SpeakingAnswerService;
import com.bandup.modules.practice.speaking.service.SpeakingGradingService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.modulith.events.ApplicationModuleListener;
import org.springframework.stereotype.Component;

/** Every handler may run twice for one event. */
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class SpeakingListener {
    SpeakingGradingService gradings;
    SpeakingAnswerService answers;
    ExaminerService examiners;
    ExamSpeakingService exams;

    @ApplicationModuleListener
    void on(SpeakingGradingRequestedEvent event) {
        gradings.enqueue(event.gradingId());
    }

    @ApplicationModuleListener
    void on(SpeakingAnswersRequestedEvent event) {
        gradings.enqueueAnswers(event.gradingId(), event.requestId());
    }

    @ApplicationModuleListener
    void on(SpeakingTryRequestedEvent event) {
        answers.enqueue(event.tryId());
    }

    @ApplicationModuleListener
    void on(ExaminerUploadedEvent event) {
        examiners.enqueue(event.examinerId());
    }

    @ApplicationModuleListener
    void on(SpeakingFinishedEvent event) {
        if (event.attemptSectionId() != null)
            exams.settle(event.userId(), event.attemptSectionId(), event.sessionId());
    }
}
