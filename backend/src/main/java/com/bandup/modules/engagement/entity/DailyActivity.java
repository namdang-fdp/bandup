package com.bandup.modules.engagement.entity;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import lombok.Getter;

import org.hibernate.annotations.UuidGenerator;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

/** A day on which the learner studied, summed up from {@link Activity}. */
@Entity
@Table(schema = "engagement", name = "daily_activity")
@Getter
public class DailyActivity {
    @Id
    @GeneratedValue
    @UuidGenerator(style = UuidGenerator.Style.VERSION_7)
    private UUID id;

    private UUID userId;
    private LocalDate activityDate;
    private int minutes;
    private int reviewsDone;
    private int exercisesDone;

    /** At most what one day can give. */
    private int xp;

    /** The goal of that day; null without one. */
    private Integer targetMinutes;

    private boolean goalMet;
    private Instant updatedAt;

    public void count(int minutes, int reviewsDone, int exercisesDone, int xp, Instant now) {
        this.minutes = minutes;
        this.reviewsDone = reviewsDone;
        this.exercisesDone = exercisesDone;
        this.xp = xp;
        judge(now);
    }

    public void aimAt(int targetMinutes, Instant now) {
        this.targetMinutes = targetMinutes;
        judge(now);
    }

    private void judge(Instant now) {
        goalMet = targetMinutes != null && minutes >= targetMinutes;
        updatedAt = now;
    }
}
