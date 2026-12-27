package com.bandup.modules.monitor.entity;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import lombok.Getter;
import lombok.Setter;

import org.hibernate.annotations.UuidGenerator;

import java.time.Instant;
import java.util.UUID;

/** One stay on one page. The page is a pattern, never the address of somebody's work. */
@Entity
@Table(schema = "monitor", name = "visit")
@Getter
@Setter
public class Visit {
    @Id
    @GeneratedValue
    @UuidGenerator(style = UuidGenerator.Style.VERSION_7)
    private UUID id;

    private UUID userId;
    private String page;
    private Instant startedAt;
    private Instant seenAt;
}
