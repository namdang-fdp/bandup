package com.bandup.modules.identity.entity;

import jakarta.persistence.EmbeddedId;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.NonNull;
import lombok.RequiredArgsConstructor;

import java.time.Instant;

/** Says that a learner went through a step of the first visit, or saw an introduction. */
@Entity
@Table(schema = "identity", name = "onboarding_mark")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@RequiredArgsConstructor
public class LearnerMark {
    @NonNull @EmbeddedId private LearnerMarkId id;

    private Instant markedAt = Instant.now();
}
