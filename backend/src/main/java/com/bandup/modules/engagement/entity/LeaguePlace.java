package com.bandup.modules.engagement.entity;

import com.bandup.modules.engagement.enumType.LeagueOutcome;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;

import lombok.Getter;

import java.time.LocalDate;
import java.util.UUID;

/** The group of a learner in one week and, once the week is closed, how it ended for them. */
@Entity
@Table(schema = "engagement", name = "league_place")
@IdClass(LeaguePlace.Key.class)
@Getter
public class LeaguePlace {
    public record Key(UUID userId, LocalDate monday) {}

    @Id private UUID userId;
    @Id private LocalDate monday;
    private int groupNo;
    private Integer xp;
    private Integer rank;

    @Enumerated(EnumType.STRING)
    private LeagueOutcome outcome;

    public void finish(int xp, int rank, LeagueOutcome outcome) {
        this.xp = xp;
        this.rank = rank;
        this.outcome = outcome;
    }
}
