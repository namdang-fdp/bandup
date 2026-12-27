package com.bandup.modules.monitor.entity;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;

import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

/** How long somebody had the site open on one Vietnamese day. */
@Entity
@Table(schema = "monitor", name = "user_day")
@IdClass(UserDay.Key.class)
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class UserDay {
    public record Key(LocalDate day, UUID userId) {}

    @Id private LocalDate day;
    @Id private UUID userId;
    private int seconds;
    private Instant seenAt;
}
