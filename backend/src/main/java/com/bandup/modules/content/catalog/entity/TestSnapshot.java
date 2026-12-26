package com.bandup.modules.content.catalog.entity;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.Table;

import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.annotations.UuidGenerator;
import org.hibernate.type.SqlTypes;

import java.time.Instant;
import java.util.HashSet;
import java.util.Set;
import java.util.UUID;

/** A test as it was submitted. Deleted once the test is published, and with the test itself. */
@Entity
@Table(schema = "content", name = "test_snapshot")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class TestSnapshot {
    @Id
    @GeneratedValue
    @UuidGenerator(style = UuidGenerator.Style.VERSION_7)
    private UUID id;

    private UUID testId;

    @JdbcTypeCode(SqlTypes.JSON)
    private TestContent content;

    /** The files the content shows, which must stay in storage as long as it does. */
    @ElementCollection
    @CollectionTable(
            schema = "content",
            name = "test_snapshot_file",
            joinColumns = @JoinColumn(name = "snapshot_id"))
    @Column(name = "object_key")
    private Set<String> objectKeys = new HashSet<>();

    @CreationTimestamp
    @Column(updatable = false)
    private Instant createdAt;

    public TestSnapshot(UUID testId, TestContent content, Set<String> objectKeys) {
        this.testId = testId;
        this.content = content;
        this.objectKeys = objectKeys;
    }
}
