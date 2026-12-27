package com.bandup.modules.control.entity;

import com.bandup.infrastructure.persistence.BaseEntity;

import jakarta.persistence.Entity;
import jakarta.persistence.Table;

import lombok.Getter;
import lombok.Setter;

import java.time.Instant;
import java.util.UUID;

@Getter
@Setter
@Entity
@Table(schema = "control", name = "announcement")
public class SiteAnnouncement extends BaseEntity {
    private String text;
    private String textEn;
    private Instant endsAt;
    private UUID createdBy;
}
