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

/** Somebody who wants to hear of a plan before it starts, every time it comes round. */
@Entity
@Table(schema = "room", name = "plan_reminder")
@IdClass(PlanReminder.Key.class)
@Getter
@AllArgsConstructor
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class PlanReminder {
    public record Key(UUID planId, UUID userId) {}

    @Id private UUID planId;
    @Id private UUID userId;
    private Instant createdAt;
}
