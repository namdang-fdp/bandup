package com.bandup.modules.engagement.event.listener;

import com.bandup.modules.billing.event.PlanEndingEvent;
import com.bandup.modules.engagement.service.NotificationService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.modulith.events.ApplicationModuleListener;
import org.springframework.stereotype.Component;

import java.time.Instant;

/** Tells learners that their plan ends. The mail about it comes from identity. */
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class PlanListener {
    NotificationService notifications;

    @ApplicationModuleListener
    void on(PlanEndingEvent event) {
        // The event has no time of its own.
        notifications.addPlanEnding(
                event.noticeId(), event.userId(), event.planName(), event.endsAt(), Instant.now());
    }
}
