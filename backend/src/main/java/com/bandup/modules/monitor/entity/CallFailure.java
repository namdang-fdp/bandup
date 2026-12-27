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

/** An unexpected failure: its kind and our own lines, without the message. */
@Entity
@Table(schema = "monitor", name = "failure")
@Getter
@Setter
public class CallFailure {
    @Id
    @GeneratedValue
    @UuidGenerator(style = UuidGenerator.Style.VERSION_7)
    private UUID id;

    private String requestId;
    private String method;
    private String route;
    private UUID userId;
    private String kind;
    private String place;
    private Instant failedAt;
}
