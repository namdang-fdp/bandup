package com.bandup.modules.engagement.event.listener;

import com.bandup.modules.content.event.TestArchivedEvent;
import com.bandup.modules.content.event.TestPublishedEvent;
import com.bandup.modules.content.event.TestReturnedEvent;
import com.bandup.modules.engagement.enumType.NotificationType;
import com.bandup.modules.engagement.service.NotificationService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.modulith.events.ApplicationModuleListener;
import org.springframework.stereotype.Component;

/**
 * Tells authors what became of their tests, unless they did it themselves. Tests decided with their
 * whole package are left to {@link PackageDecidedListener}.
 */
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class TestReviewListener {
    NotificationService notifications;

    @ApplicationModuleListener
    void on(TestPublishedEvent event) {
        if (event.byAuthor() || event.packageId() != null) return;
        notifications.addTest(
                event.id(),
                event.authorId(),
                NotificationType.TEST_PUBLISHED,
                event.testId(),
                event.title(),
                null,
                event.publishedAt());
    }

    @ApplicationModuleListener
    void on(TestReturnedEvent event) {
        if (event.byAuthor() || event.packageId() != null) return;
        notifications.addTest(
                event.id(),
                event.authorId(),
                NotificationType.TEST_RETURNED,
                event.testId(),
                event.title(),
                event.note(),
                event.returnedAt());
    }

    @ApplicationModuleListener
    void on(TestArchivedEvent event) {
        if (event.byAuthor() || event.packageId() != null) return;
        notifications.addTest(
                event.id(),
                event.authorId(),
                NotificationType.TEST_ARCHIVED,
                event.testId(),
                event.title(),
                event.note(),
                event.archivedAt());
    }
}
