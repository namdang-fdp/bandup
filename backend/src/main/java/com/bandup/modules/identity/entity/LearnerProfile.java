package com.bandup.modules.identity.entity;

import com.bandup.modules.identity.enumType.TargetExam;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.NonNull;
import lombok.RequiredArgsConstructor;
import lombok.Setter;

import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

/** Study goals and languages. Created on the first write; a null target or uiLocale is unset. */
@Entity
@Table(schema = "identity", name = "learner_profile")
@Getter
@Setter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@RequiredArgsConstructor
public class LearnerProfile {
    @Id
    @NonNull
    @Setter(AccessLevel.NONE)
    private UUID userId;

    @Enumerated(EnumType.STRING)
    private TargetExam targetExam;

    private String targetLevel;
    private LocalDate examDate;
    private String uiLocale;
    private String explanationLocale = "vi";
    private String timezone = "Asia/Ho_Chi_Minh";

    @CreationTimestamp
    @Column(updatable = false)
    @Setter(AccessLevel.NONE)
    private Instant createdAt;

    @UpdateTimestamp
    @Setter(AccessLevel.NONE)
    private Instant updatedAt;
}
