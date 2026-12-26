package com.bandup.modules.room.entity;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;

import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.LocalDate;
import java.util.UUID;

/** Minutes with any picture, by the learner's own day. */
@Entity
@Table(schema = "room", name = "call_minutes")
@IdClass(CallMinutes.Key.class)
@Getter
@AllArgsConstructor
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class CallMinutes {
    public record Key(UUID userId, LocalDate day) {}

    @Id private UUID userId;
    @Id private LocalDate day;
    private int minutes;
}
