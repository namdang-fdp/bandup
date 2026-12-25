package com.bandup.modules.identity.entity;

import com.bandup.modules.identity.enumType.PlanMailStatus;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import lombok.Getter;

import java.time.Instant;
import java.util.UUID;

/** The mail about one plan that ends soon. */
@Entity
@Table(schema = "identity", name = "plan_mail")
@Getter
public class PlanMail {
    @Id private UUID noticeId;
    private UUID userId;
    private String planName;
    private Instant endsAt;
    private boolean lastDay;

    @Enumerated(EnumType.STRING)
    private PlanMailStatus status;

    private Instant createdAt;
    private Instant updatedAt;
}
