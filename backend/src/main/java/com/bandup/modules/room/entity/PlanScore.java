package com.bandup.modules.room.entity;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;

import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.UUID;

/** An attempt its learner shows to the room. The scores themselves stay where they are. */
@Entity
@Table(schema = "room", name = "plan_score")
@IdClass(PlanScore.Key.class)
@Getter
@AllArgsConstructor
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class PlanScore {
    public record Key(UUID planId, Instant startsAt, UUID userId) {}

    @Id private UUID planId;
    @Id private Instant startsAt;
    @Id private UUID userId;
    private UUID attemptId;
    private Instant createdAt;
}
