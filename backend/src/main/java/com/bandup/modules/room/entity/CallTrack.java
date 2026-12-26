package com.bandup.modules.room.entity;

import com.bandup.modules.room.enumType.CallCut;
import com.bandup.modules.room.enumType.CallSource;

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

/** Something one page sends. Its id is also its name at the provider. */
@Entity
@Table(schema = "room", name = "call_track")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class CallTrack {
    @Id
    @GeneratedValue
    @UuidGenerator(style = UuidGenerator.Style.VERSION_7)
    private UUID id;

    private UUID seatId;

    @Enumerated(EnumType.STRING)
    private CallSource source;

    private String mid;

    /** Whether media flows. Asking the provider for it before fails. */
    private boolean live;

    private boolean muted;
    private Instant openedAt;
    private Instant closedAt;

    @Setter
    @Enumerated(EnumType.STRING)
    private CallCut cut;

    public CallTrack(UUID seatId, CallSource source, String mid, boolean muted, Instant now) {
        this.seatId = seatId;
        this.source = source;
        this.mid = mid;
        this.muted = muted;
        openedAt = now;
    }

    public boolean isOpen() {
        return closedAt == null;
    }

    public void flows(boolean muted) {
        live = true;
        this.muted = muted;
    }

    public void close(Instant now) {
        if (closedAt == null) closedAt = now;
    }
}
