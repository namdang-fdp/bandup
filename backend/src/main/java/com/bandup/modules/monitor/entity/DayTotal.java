package com.bandup.modules.monitor.entity;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.LocalDate;

/** A finished day. Belongs to nobody, so it stays when the rows behind it go. */
@Entity
@Table(schema = "monitor", name = "day_total")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor
public class DayTotal {
    @Id private LocalDate day;
    private int people;
    private int visits;
    private long seconds;
    private long calls;
    private long failed;
}
