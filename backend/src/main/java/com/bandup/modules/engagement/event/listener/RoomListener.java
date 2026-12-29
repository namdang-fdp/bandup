package com.bandup.modules.engagement.event.listener;

import com.bandup.modules.engagement.service.ActivityService;
import com.bandup.modules.engagement.service.NotificationService;
import com.bandup.modules.room.event.FocusFinishedEvent;
import com.bandup.modules.room.event.RoomInvitedEvent;
import com.bandup.modules.room.event.StudyReminderEvent;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.modulith.events.ApplicationModuleListener;
import org.springframework.stereotype.Component;

import java.time.Instant;

/** Tells learners about study rooms, and counts focus there towards the streak. */
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class RoomListener {
    NotificationService notifications;
    ActivityService activities;

    @ApplicationModuleListener
    void on(RoomInvitedEvent event) {
        // The event has no time of its own.
        notifications.addInvitation(
                event.id(),
                event.userId(),
                event.roomId(),
                event.roomName(),
                event.inviterId(),
                event.inviterName(),
                event.expiresAt(),
                Instant.now());
    }

    @ApplicationModuleListener
    void on(StudyReminderEvent event) {
        notifications.addStudyReminder(
                event.id(),
                event.userId(),
                event.roomId(),
                event.roomName(),
                event.title(),
                event.startsAt(),
                Instant.now());
    }

    @ApplicationModuleListener
    void on(FocusFinishedEvent event) {
        activities.recordFocus(event.id(), event.userId(), event.startedAt(), event.endedAt());
    }
}
