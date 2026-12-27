package com.bandup.modules.intake.entity;

import com.bandup.infrastructure.persistence.BaseEntity;
import com.bandup.modules.intake.enumType.ActionKind;
import com.bandup.modules.intake.enumType.ActionStatus;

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

/** What a reviewer decided about many items at once. One at a time for each package. */
@Entity
@Table(schema = "intake", name = "package_action")
@Getter
@Setter
public class PackageAction extends BaseEntity {
    private UUID packageId;
    private UUID actorId;

    @Enumerated(EnumType.STRING)
    private ActionKind kind;

    /** Whether the actor could publish their own content when they pressed the button. */
    private boolean ownAllowed;

    private String note;

    @JdbcTypeCode(SqlTypes.JSON)
    private List<ActionTarget> items;

    /** Grows while the job works, so another run takes only the rest. */
    @JdbcTypeCode(SqlTypes.JSON)
    private List<ActionResult> results;

    @Enumerated(EnumType.STRING)
    private ActionStatus status;
}
