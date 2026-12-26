package com.bandup.modules.room.entity;

import com.bandup.modules.room.enumType.CallKind;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;

import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.Instant;

/** Our own estimate of what the provider sent to all browsers within one hour. */
@Entity
@Table(schema = "room", name = "call_usage")
@IdClass(CallUsage.Key.class)
@Getter
@AllArgsConstructor
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class CallUsage {
    public record Key(Instant hour, CallKind kind) {}

    @Id private Instant hour;

    @Id
    @Enumerated(EnumType.STRING)
    private CallKind kind;

    private long bytes;
}
