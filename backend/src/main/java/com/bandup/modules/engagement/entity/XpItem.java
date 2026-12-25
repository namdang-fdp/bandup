package com.bandup.modules.engagement.entity;

import com.bandup.modules.engagement.enumType.ActivitySource;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;

import lombok.Getter;

import java.time.LocalDate;
import java.util.UUID;

/** What one card, sentence or test was worth on one day of a learner. */
@Entity
@Table(schema = "engagement", name = "xp_item")
@IdClass(XpItem.Key.class)
@Getter
public class XpItem {
    public record Key(UUID userId, LocalDate activityDate, ActivitySource source, String item) {}

    @Id private UUID userId;
    @Id private LocalDate activityDate;

    @Id
    @Enumerated(EnumType.STRING)
    private ActivitySource source;

    @Id private String item;
    private int xp;
}
