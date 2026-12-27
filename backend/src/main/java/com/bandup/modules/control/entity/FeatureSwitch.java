package com.bandup.modules.control.entity;

import com.bandup.modules.control.enumType.Feature;
import com.bandup.modules.control.enumType.FeatureLevel;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;
import java.util.UUID;

@Getter
@Setter
@Entity
@Table(schema = "control", name = "feature")
@AllArgsConstructor
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class FeatureSwitch {
    @Id
    @Enumerated(EnumType.STRING)
    private Feature code;

    @Enumerated(EnumType.STRING)
    private FeatureLevel level;

    /** Null until somebody changes the first value. */
    private UUID updatedBy;

    private Instant updatedAt;
}
