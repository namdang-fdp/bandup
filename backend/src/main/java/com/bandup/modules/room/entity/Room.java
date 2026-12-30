package com.bandup.modules.room.entity;

import com.bandup.infrastructure.persistence.BaseEntity;
import com.bandup.modules.room.enumType.RoomKind;
import com.bandup.modules.room.enumType.RoomPrivacy;
import com.bandup.modules.room.enumType.RoomStatus;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;

import lombok.Getter;
import lombok.Setter;

import java.time.Instant;
import java.util.UUID;

/** Lock the row before changing who is in the room, or two take the last seat. */
@Entity
@Table(schema = "room", name = "room")
@Getter
@Setter
public class Room extends BaseEntity {
    private String code;
    private String name;
    private String description;

    @Enumerated(EnumType.STRING)
    private RoomPrivacy privacy;

    @Enumerated(EnumType.STRING)
    private RoomKind kind = RoomKind.STUDY;

    /** Null in an alley. */
    private UUID hostId;

    private int maxMembers;

    @Enumerated(EnumType.STRING)
    private RoomStatus status = RoomStatus.OPEN;

    /** When somebody was last present. */
    private Instant lastActiveAt;

    public boolean isStudy() {
        return kind == RoomKind.STUDY;
    }

    public boolean isOpen() {
        return status == RoomStatus.OPEN;
    }

    /** What sockets listen to. */
    public String topic() {
        return "room:" + getId();
    }
}
