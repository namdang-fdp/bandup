package com.bandup.modules.practice.event.listener;

import com.bandup.modules.billing.api.BillingApi;
import com.bandup.modules.practice.event.AiGradingFinishedEvent;
import com.bandup.modules.practice.event.AiGradingRequestedEvent;
import com.bandup.modules.practice.scoring.service.GradingService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.modulith.events.ApplicationModuleListener;
import org.springframework.stereotype.Component;

/** Both handlers may run twice for one event. */
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class AiGradingListener {
    GradingService gradings;
    BillingApi billing;

    @ApplicationModuleListener
    void on(AiGradingRequestedEvent event) {
        gradings.enqueue(event.gradingId());
    }

    @ApplicationModuleListener
    void on(AiGradingFinishedEvent event) {
        if (event.succeeded()) billing.commit(event.gradingId());
        else billing.release(event.gradingId());
    }
}
