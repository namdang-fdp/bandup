package com.bandup.modules.intake.entity;

import com.bandup.infrastructure.persistence.BaseEntity;
import com.bandup.modules.intake.enumType.SourceKind;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;

import lombok.Getter;
import lombok.Setter;

import java.util.UUID;

/** What one sender sent at once. Never changes after it arrives. */
@Entity
@Table(schema = "intake", name = "package")
@Getter
@Setter
public class IntakePackage extends BaseEntity {
    private UUID senderId;

    /** The sender's own name for it, unique among theirs. */
    private String senderRef;

    /** SHA-256 of the request, so sending again and sending something else can be told apart. */
    private String contentHash;

    private String type;
    private String title;

    @Enumerated(EnumType.STRING)
    private SourceKind sourceKind;

    private String sourceName;
    private String sourceUrl;

    /** For everybody, after a review. Otherwise it stays with the sender. */
    private boolean submit;

    /** Sent with a token for large amounts, so the limits on drafts do not apply. */
    private boolean bulk;

    private UUID tokenId;
    private String tokenName;
}
