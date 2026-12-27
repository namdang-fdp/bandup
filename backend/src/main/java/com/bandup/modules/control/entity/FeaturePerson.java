package com.bandup.modules.control.entity;

import com.bandup.infrastructure.persistence.BaseEntity;
import com.bandup.modules.control.enumType.Feature;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;

import lombok.Getter;
import lombok.Setter;

import java.time.Instant;
import java.util.UUID;

@Getter
@Setter
@Entity
@Table(schema = "control", name = "feature_person")
public class FeaturePerson extends BaseEntity {
    @Enumerated(EnumType.STRING)
    private Feature featureCode;

    private UUID userId;

    /** Null: until taken off the list. */
    private Instant endsAt;

    private String note;
    private UUID createdBy;
}
