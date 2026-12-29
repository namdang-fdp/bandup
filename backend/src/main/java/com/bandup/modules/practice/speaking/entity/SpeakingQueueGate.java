package com.bandup.modules.practice.speaking.entity;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import lombok.Getter;

/** One row. Whoever changes the queue locks it first, and before any session. */
@Entity
@Table(schema = "practice", name = "speaking_queue_gate")
@Getter
public class SpeakingQueueGate {
    public static final int ID = 1;

    @Id private int id;
}
