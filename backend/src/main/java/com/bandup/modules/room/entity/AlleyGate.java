package com.bandup.modules.room.entity;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import lombok.Getter;

/** One row. Whoever changes who is in an alley locks it first, and before any room. */
@Entity
@Table(schema = "room", name = "alley_gate")
@Getter
public class AlleyGate {
    public static final int ID = 1;

    @Id private int id;
}
