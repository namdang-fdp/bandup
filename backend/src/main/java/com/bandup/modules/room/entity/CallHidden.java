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

/** Somebody whose picture and voice a learner does not want, in every room. */
@Entity
@Table(schema = "room", name = "call_hidden")
@IdClass(CallHidden.Key.class)
@Getter
@AllArgsConstructor
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class CallHidden {
    public record Key(UUID userId, UUID hiddenId) {}

    @Id private UUID userId;
    @Id private UUID hiddenId;
    private Instant createdAt;
}
