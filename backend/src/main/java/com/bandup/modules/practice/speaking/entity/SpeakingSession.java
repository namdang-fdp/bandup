package com.bandup.modules.practice.speaking.entity;

import com.bandup.infrastructure.persistence.BaseEntity;
import com.bandup.modules.practice.enumType.ExamCode;
import com.bandup.modules.practice.speaking.enumType.EndReason;
import com.bandup.modules.practice.speaking.enumType.SpeakingMode;
import com.bandup.modules.practice.speaking.enumType.SpeakingRoom;
import com.bandup.modules.practice.speaking.enumType.SpeakingStatus;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;

import lombok.AccessLevel;
import lombok.Getter;
import lombok.Setter;

import org.hibernate.annotations.BatchSize;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

/** One visit to the speaking room. Its id is also the request id for billing. */
@Entity
@Table(schema = "practice", name = "speaking_session")
@Getter
@Setter
public class SpeakingSession extends BaseEntity {
    private UUID userId;
    private UUID testId;

    /** The part of an attempt that this session answers. Null for speaking on its own. */
    private UUID attemptSectionId;

    @JdbcTypeCode(SqlTypes.JSON)
    private List<UUID> sectionIds;

    @Enumerated(EnumType.STRING)
    private ExamCode examCode;

    @Enumerated(EnumType.STRING)
    private SpeakingMode mode;

    @Enumerated(EnumType.STRING)
    private SpeakingStatus status = SpeakingStatus.CREATED;

    @Enumerated(EnumType.STRING)
    private EndReason endReason;

    /** Null when it was deleted, or when nobody was chosen. */
    private UUID examinerId;

    private String voice;

    @Enumerated(EnumType.STRING)
    private SpeakingRoom room = SpeakingRoom.EXAM;

    private int maxSeconds;
    private Integer seconds;

    /** The use that this session holds, or null when whoever opened it settles that. */
    private String featureCode;

    private String ticketHash;
    private Instant ticketExpiresAt;

    /** See IdentityApi.loginId. */
    private String loginId;

    /** The side whose ai-service holds the room, see Side. */
    private String side;

    /** Whether the room was given the free key of Azure Speech. */
    private boolean freeKey;

    private Instant startedAt;
    private Instant endedAt;

    @OneToMany(mappedBy = "session", cascade = CascadeType.ALL)
    @OrderBy("turn")
    @BatchSize(size = 50)
    @Setter(AccessLevel.NONE)
    private List<SpeakingAnswer> answers = new ArrayList<>();

    /** The room had no place after all, so nothing has begun. */
    public void comeBackLater() {
        status = SpeakingStatus.CREATED;
        startedAt = null;
        side = null;
        freeKey = false;
    }

    public void close(EndReason reason, Integer lasted, Instant now) {
        status = reason.ours() ? SpeakingStatus.FAILED : SpeakingStatus.ENDED;
        endReason = reason;
        seconds = lasted;
        endedAt = now;
        // Nothing of the sign-in is needed any more.
        ticketHash = null;
        ticketExpiresAt = null;
        loginId = null;
    }
}
