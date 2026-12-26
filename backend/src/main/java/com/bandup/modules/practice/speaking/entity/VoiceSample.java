package com.bandup.modules.practice.speaking.entity;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.Instant;

/** One sentence in one voice, made once for everybody. */
@Entity
@Table(schema = "practice", name = "voice_sample")
@Getter
@NoArgsConstructor
@AllArgsConstructor
public class VoiceSample {
    @Id private String voice;

    private String objectKey;
    private Instant createdAt;
}
