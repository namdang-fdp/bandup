package com.bandup.modules.analytics.event.listener;

import com.bandup.modules.analytics.service.AnalysisService;
import com.bandup.modules.practice.event.AiGradingFinishedEvent;
import com.bandup.modules.practice.event.AttemptSubmittedEvent;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.modulith.events.ApplicationModuleListener;
import org.springframework.stereotype.Component;

/** Both only say that there is something new to read, so twice, late or swapped does no harm. */
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class AttemptListener {
    AnalysisService analyses;

    @ApplicationModuleListener
    void on(AttemptSubmittedEvent event) {
        analyses.refresh(event.attemptId());
    }

    /** Essays are scored long after the attempt. */
    @ApplicationModuleListener
    void on(AiGradingFinishedEvent event) {
        if (event.succeeded()) analyses.refresh(event.attemptId());
    }
}
