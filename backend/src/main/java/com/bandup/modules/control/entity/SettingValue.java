package com.bandup.modules.control.entity;

import com.bandup.modules.control.enumType.Setting;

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

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Getter
@Setter
@Entity
@Table(schema = "control", name = "setting")
@AllArgsConstructor
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class SettingValue {
    @Id
    @Enumerated(EnumType.STRING)
    private Setting code;

    /** Null: no limit. */
    private BigDecimal amount;

    private UUID updatedBy;
    private Instant updatedAt;
}
