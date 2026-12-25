package com.bandup.modules.engagement.entity;

import com.bandup.modules.engagement.enumType.Division;
import com.bandup.modules.engagement.enumType.LeagueOutcome;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import lombok.Getter;

import java.time.Instant;
import java.util.UUID;

/** A learner who takes part, or once did: the division is kept for when they come back. */
@Entity
@Table(schema = "engagement", name = "league_member")
@Getter
public class LeagueMember {
    @Id private UUID userId;

    @Enumerated(EnumType.STRING)
    private Division division;

    /** Null while not taking part. */
    private Instant joinedAt;

    public void join(Instant now) {
        if (joinedAt == null) joinedAt = now;
    }

    public void leave() {
        joinedAt = null;
    }

    public void move(LeagueOutcome outcome) {
        division =
                switch (outcome) {
                    case UP -> Division.values()[division.ordinal() + 1];
                    case STAY -> division;
                    case DOWN -> Division.values()[division.ordinal() - 1];
                };
    }
}
