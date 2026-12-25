package com.bandup.modules.engagement.entity;

import com.bandup.modules.engagement.enumType.ReminderChannel;
import com.bandup.modules.engagement.enumType.ReminderKind;
import com.bandup.modules.engagement.enumType.ReminderStatus;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import lombok.Getter;
import lombok.Setter;

import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UuidGenerator;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

/** At most one per learner and day. The id stops the mail service from sending it twice. */
@Entity
@Table(schema = "engagement", name = "reminder")
@Getter
@Setter
public class Reminder {
    @Id
    @GeneratedValue
    @UuidGenerator(style = UuidGenerator.Style.VERSION_7)
    private UUID id;

    private UUID userId;

    /** The learner's day. */
    private LocalDate reminderDate;

    @Enumerated(EnumType.STRING)
    private ReminderKind kind;

    @Enumerated(EnumType.STRING)
    private ReminderChannel channel = ReminderChannel.EMAIL;

    @Enumerated(EnumType.STRING)
    private ReminderStatus status = ReminderStatus.SCHEDULED;

    private int streak;
    private int minutes;
    private int targetMinutes;
    private Instant scheduledFor;
    private Instant sentAt;

    @CreationTimestamp private Instant createdAt;
}
