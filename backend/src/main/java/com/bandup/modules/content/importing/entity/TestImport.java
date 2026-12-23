package com.bandup.modules.content.importing.entity;

import com.bandup.infrastructure.persistence.BaseEntity;
import com.bandup.modules.content.catalog.enumType.SourceType;
import com.bandup.modules.content.importing.enumType.ImportStatus;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;

import lombok.Getter;
import lombok.Setter;

import java.util.UUID;

/** Remembers what an author imported. It disappears with its test, so it can be imported again. */
@Entity
@Table(schema = "content", name = "import_job")
@Getter
@Setter
public class TestImport extends BaseEntity {
    @Enumerated(EnumType.STRING)
    private SourceType sourceType;

    private String sourceRef;

    @Enumerated(EnumType.STRING)
    private ImportStatus status;

    private UUID testId;
    private UUID requestedBy;

    /** SHA-256 of the request as we understood it, unique per author. */
    private String contentHash;
}
