package com.bandup.modules.room.entity;

import com.bandup.modules.room.enumType.CallCut;
import com.bandup.modules.room.enumType.CallQuality;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import org.hibernate.annotations.UuidGenerator;

import java.time.Instant;
import java.util.UUID;

/** Something one page gets from another. */
@Entity
@Table(schema = "room", name = "call_view")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class CallView {
    @Id
    @GeneratedValue
    @UuidGenerator(style = UuidGenerator.Style.VERSION_7)
    private UUID id;

    private UUID seatId;
    private UUID trackId;

    /** Null until the provider gave it a place. */
    @Setter private String mid;

    @Setter
    @Enumerated(EnumType.STRING)
    private CallQuality quality;

    private Instant openedAt;
    private Instant closedAt;

    @Setter
    @Enumerated(EnumType.STRING)
    private CallCut cut;

    public CallView(UUID seatId, UUID trackId, CallQuality quality, Instant now) {
        this.seatId = seatId;
        this.trackId = trackId;
        this.quality = quality;
        openedAt = now;
    }

    public boolean isOpen() {
        return closedAt == null;
    }

    public void close(Instant now) {
        if (closedAt == null) closedAt = now;
    }
}
