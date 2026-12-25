package com.bandup.modules.engagement.entity;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.NonNull;
import lombok.RequiredArgsConstructor;
import lombok.Setter;

import org.hibernate.annotations.UpdateTimestamp;

import java.time.Instant;
import java.time.LocalTime;
import java.util.UUID;

/** The daily goal and when to be reminded of it. */
@Entity
@Table(schema = "engagement", name = "goal_setting")
@Getter
@Setter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@RequiredArgsConstructor
public class GoalSetting {
    @Id
    @NonNull
    @Setter(AccessLevel.NONE)
    private UUID userId;

    /** Goes out in every mail as it is. All it can do is turn the reminders off. */
    @NonNull
    @Setter(AccessLevel.NONE)
    private String unsubscribeToken;

    private int targetMinutes;
    private boolean reminderEnabled;

    /** On the learner's clock. */
    private LocalTime reminderTime;

    private Instant reminderSince;
    private Instant nextReminderAt;

    @UpdateTimestamp
    @Setter(AccessLevel.NONE)
    private Instant updatedAt;
}
