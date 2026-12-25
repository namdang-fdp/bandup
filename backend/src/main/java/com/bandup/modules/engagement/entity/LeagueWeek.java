package com.bandup.modules.engagement.entity;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import lombok.Getter;

import java.time.Instant;
import java.time.LocalDate;

/** At most one week is open. Whoever changes groups or results holds its row. */
@Entity
@Table(schema = "engagement", name = "league_week")
@Getter
public class LeagueWeek {
    @Id private LocalDate monday;
    private Instant closedAt;

    public void close(Instant now) {
        closedAt = now;
    }
}
