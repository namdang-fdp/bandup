package com.bandup.modules.room.entity;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import org.hibernate.annotations.UuidGenerator;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.util.HexFormat;
import java.util.UUID;

/** One page in the call of a room. A person has at most one, in all rooms together. */
@Entity
@Table(schema = "room", name = "call_seat")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class CallSeat {
    @Id
    @GeneratedValue
    @UuidGenerator(style = UuidGenerator.Style.VERSION_7)
    private UUID id;

    private UUID roomId;
    private UUID userId;

    /** The seat belongs to one session, so signing out empties it. */
    private String sessionHash;

    /** Null until the provider opened one. Never leaves the server. */
    @Setter private String line;

    private Instant enteredAt;

    /** Last sign of the page. */
    private Instant seenAt;

    private Instant leftAt;

    public CallSeat(UUID roomId, UUID userId, String cookie, Instant now) {
        this.roomId = roomId;
        this.userId = userId;
        sessionHash = hash(cookie);
        enteredAt = now;
        seenAt = now;
    }

    /** The cookie itself is never stored. */
    public static String hash(String cookie) {
        try {
            var digest = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(digest.digest(cookie.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    public boolean belongsTo(UUID userId, String cookie) {
        return this.userId.equals(userId) && sessionHash.equals(hash(cookie));
    }

    public boolean isTaken() {
        return leftAt == null;
    }

    public void leave(Instant now) {
        leftAt = now;
    }
}
