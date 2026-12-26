package com.bandup.modules.practice.event.listener;

import com.bandup.modules.practice.event.ExaminerUploadedEvent;
import com.bandup.modules.practice.event.SpeakingGradingRequestedEvent;
import com.bandup.modules.practice.speaking.service.ExaminerService;
import com.bandup.modules.practice.speaking.service.SpeakingGradingService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.modulith.events.ApplicationModuleListener;
import org.springframework.stereotype.Component;

/** Both handlers may run twice for one event. */
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class SpeakingListener {
    SpeakingGradingService gradings;
    ExaminerService examiners;

    @ApplicationModuleListener
    void on(SpeakingGradingRequestedEvent event) {
        gradings.enqueue(event.gradingId());
    }

    @ApplicationModuleListener
    void on(ExaminerUploadedEvent event) {
        examiners.enqueue(event.examinerId());
    }
}
