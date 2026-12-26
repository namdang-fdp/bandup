package com.bandup.modules.room.entity;

import com.bandup.infrastructure.persistence.BaseEntity;

import jakarta.persistence.Entity;
import jakarta.persistence.Table;

import lombok.Getter;
import lombok.Setter;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

/** Something a learner wants to get done on one day. Theirs alone unless they show it to a room. */
@Entity
@Table(schema = "room", name = "study_task")
@Getter
@Setter
public class StudyTask extends BaseEntity {
    private UUID userId;
    private String title;
    private LocalDate day;
    private Instant completedAt;

    /** The room whose members see it, or null. */
    private UUID roomId;

    public boolean isDone() {
        return completedAt != null;
    }

    public void setDone(boolean done, Instant now) {
        if (done && completedAt == null) completedAt = now;
        if (!done) completedAt = null;
    }
}
