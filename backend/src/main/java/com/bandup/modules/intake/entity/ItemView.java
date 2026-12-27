package com.bandup.modules.intake.entity;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;

import lombok.Getter;

import java.time.Instant;
import java.util.UUID;

/** A reviewer opened this revision of an item. */
@Entity
@Table(schema = "intake", name = "item_view")
@IdClass(ItemView.Key.class)
@Getter
public class ItemView {
    public record Key(UUID itemId, UUID reviewerId, UUID revision) {}

    @Id private UUID itemId;
    @Id private UUID reviewerId;
    @Id private UUID revision;
    private Instant viewedAt;
}
