package com.bandup.modules.engagement.entity;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import lombok.Getter;

import java.time.Instant;
import java.util.UUID;

/** All XP of a learner. Whoever writes activity of the learner holds this row. */
@Entity
@Table(schema = "engagement", name = "xp_total")
@Getter
public class XpTotal {
    @Id private UUID userId;
    private int xp;
    private Instant updatedAt;

    public void count(int xp, Instant now) {
        this.xp = xp;
        updatedAt = now;
    }
}
