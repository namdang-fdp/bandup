package com.bandup.modules.monitor.entity;

import com.bandup.modules.monitor.enumType.AlertKind;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import lombok.Getter;
import lombok.Setter;

import org.hibernate.annotations.UuidGenerator;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(schema = "monitor", name = "alert")
@Getter
@Setter
public class Alert {
    @Id
    @GeneratedValue
    @UuidGenerator(style = UuidGenerator.Style.VERSION_7)
    private UUID id;

    @Enumerated(EnumType.STRING)
    private AlertKind kind;

    /** Which one, for example the service or the route. */
    private String subject;

    /** The numbers behind it, as they were when it opened. */
    private String detail;

    private Instant openedAt;
    private Instant closedAt;

    /** When Discord took it. */
    private Instant toldAt;
}
