package com.bandup.modules.content.importing.entity;

import com.bandup.infrastructure.persistence.BaseEntity;
import com.bandup.modules.content.importing.enumType.ImportFileRole;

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

@Entity
@Table(schema = "content", name = "import_file")
@Getter
@Setter
public class ImportFile extends BaseEntity {
    /** Null once the import or its test is gone. Then the file goes too. */
    private UUID importJobId;

    private int orderIndex;

    @Enumerated(EnumType.STRING)
    private ImportFileRole role;

    /** As the user calls it. Only for showing. */
    private String name;

    /** Null for pasted text, and after 30 days. */
    private String objectKey;

    private String mimeType;
    private Integer fromPage;
    private Integer toPage;
    private Integer pageCount;

    /** Null until it was read, and again once the test is published. */
    @JdbcTypeCode(SqlTypes.JSON)
    private List<ImportPage> pages;
}
