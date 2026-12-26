package com.bandup.modules.room.entity;

import com.bandup.infrastructure.persistence.BaseEntity;
import com.bandup.modules.room.enumType.PlanRepeat;
import com.bandup.modules.room.policy.PlanPolicy;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;

import lombok.Getter;
import lombok.Setter;

import java.time.Duration;
import java.time.Instant;
import java.util.UUID;

/** A time a room studies together, once or again and again. */
@Entity
@Table(schema = "room", name = "study_plan")
@Getter
@Setter
public class StudyPlan extends BaseEntity {
    private UUID roomId;
    private UUID createdBy;
    private String title;

    @Enumerated(EnumType.STRING)
    private PlanRepeat repeats;

    private Instant firstAt;

    /** Of whoever planned it, for the repeated ones. */
    private String zone;

    private int minutes;

    /** A test everybody takes, or null. */
    private UUID testId;

    /** The one that runs or comes next; the last one stays once it is over. */
    private Instant startsAt;

    private Instant endsAt;

    /** Null when nobody has to be reminded of this one any more. */
    private Instant remindAt;

    public Duration length() {
        return Duration.ofMinutes(minutes);
    }

    /** Finds the next one after the plan or the time changed. */
    public void arrange(Instant now) {
        startsAt = PlanPolicy.next(this, now);
        endsAt = startsAt.plus(length());
        var due = startsAt.minus(PlanPolicy.AHEAD);
        remindAt = due.isAfter(now) ? due : null;
    }
}
