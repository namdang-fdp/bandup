package com.bandup.modules.identity.entity;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.util.UUID;

/** Reference data owned by migrations; the code is what @PreAuthorize checks. */
@Entity
@Table(schema = "identity", name = "permission")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Permission {
    @Id private UUID id;
    private String code;
}
