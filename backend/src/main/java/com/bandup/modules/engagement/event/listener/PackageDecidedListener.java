package com.bandup.modules.engagement.event.listener;

import com.bandup.modules.engagement.enumType.NotificationType;
import com.bandup.modules.engagement.service.NotificationService;
import com.bandup.modules.intake.event.PackageDecidedEvent;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.modulith.events.ApplicationModuleListener;
import org.springframework.stereotype.Component;

/** Tells senders what became of their package, once for each decision. */
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class PackageDecidedListener {
    NotificationService notifications;

    @ApplicationModuleListener
    void on(PackageDecidedEvent event) {
        if (event.bySender()) return;
        var type =
                switch (event.decision()) {
                    case "PUBLISH" -> NotificationType.PACKAGE_PUBLISHED;
                    case "RETURN" -> NotificationType.PACKAGE_RETURNED;
                    case "RETRACT" -> NotificationType.PACKAGE_RETRACTED;
                    default -> throw new IllegalArgumentException(event.decision());
                };
        notifications.addPackage(
                event.id(),
                event.senderId(),
                type,
                event.packageId(),
                event.title(),
                event.count(),
                event.note(),
                event.decidedAt());
    }
}
