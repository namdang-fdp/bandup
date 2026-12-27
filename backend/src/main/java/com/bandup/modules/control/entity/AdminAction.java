package com.bandup.modules.control.entity;

import com.bandup.infrastructure.persistence.BaseEntity;

import jakarta.persistence.Entity;
import jakarta.persistence.Table;

import lombok.Getter;
import lombok.Setter;

import java.util.UUID;

@Getter
@Setter
@Entity
@Table(schema = "control", name = "admin_action")
public class AdminAction extends BaseEntity {
    private UUID actorId;
    private String action;
    private UUID targetId;
    private String detail;
}
