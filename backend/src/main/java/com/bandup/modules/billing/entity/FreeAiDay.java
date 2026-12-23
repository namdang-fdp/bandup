package com.bandup.modules.billing.entity;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;

import lombok.Getter;

import java.time.LocalDate;

/** What all free users together used on one day in Vietnam. */
@Entity
@Table(schema = "billing", name = "free_ai_day")
@IdClass(FreeAiDay.Key.class)
@Getter
public class FreeAiDay {
    public record Key(LocalDate day, String featureCode) {}

    @Id private LocalDate day;
    @Id private String featureCode;
    private int usedCount;
}
