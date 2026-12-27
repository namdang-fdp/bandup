package com.bandup.modules.intake.entity;

import com.bandup.infrastructure.persistence.BaseEntity;
import com.bandup.modules.intake.api.dto.IntakeFinding;
import com.bandup.modules.intake.enumType.ItemState;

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
 * One test, deck or question of a package. Read {@link ItemSummary} when the data is not needed.
 */
@Entity
@Table(schema = "intake", name = "item")
@Getter
@Setter
public class IntakeItem extends BaseEntity {
    private UUID packageId;
    private int orderIndex;
    private String ref;

    /** The JSON the sender gave. Null once it is forgotten, or when it could not be read. */
    @JdbcTypeCode(SqlTypes.JSON)
    private String data;

    @Enumerated(EnumType.STRING)
    private ItemState state;

    /** The version of the content the machine checked. Content edited since needs a person. */
    private Integer checkedVersion;

    /** The version AI solved again. */
    private Integer solvedVersion;

    @JdbcTypeCode(SqlTypes.JSON)
    private List<IntakeFinding> findings;
}
