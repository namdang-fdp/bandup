package com.bandup.modules.content.importing.entity;

import com.bandup.infrastructure.persistence.BaseEntity;
import com.bandup.modules.content.catalog.enumType.ExamCode;
import com.bandup.modules.content.catalog.enumType.SourceType;
import com.bandup.modules.content.importing.enumType.ImportFailure;
import com.bandup.modules.content.importing.enumType.ImportStatus;
import com.bandup.modules.content.importing.enumType.ImportStep;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;

import lombok.Getter;
import lombok.Setter;

import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.util.List;
import java.util.UUID;

/**
 * Remembers what an author imported. It disappears with its test, so it can be imported again. With
 * an exam code it is an import by AI, which works in the background; the fields below belong to it.
 */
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

    @Enumerated(EnumType.STRING)
    private ExamCode examCode;

    private String title;

    /**
     * Decided when the user asked: the import takes a use of the plan, and its draft counts. The
     * job must not work it out again, as roles change.
     */
    private boolean quotaHeld;

    @Enumerated(EnumType.STRING)
    private ImportStep step;

    private int stepsDone;
    private int stepsTotal;

    @Enumerated(EnumType.STRING)
    private ImportFailure error;

    /** The name of the file that is to blame. */
    private String errorFile;

    @JdbcTypeCode(SqlTypes.JSON)
    private List<ImportMark> marks;
}
