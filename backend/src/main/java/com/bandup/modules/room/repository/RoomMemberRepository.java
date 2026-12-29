package com.bandup.modules.room.repository;

import com.bandup.modules.room.entity.RoomMember;
import com.bandup.modules.room.entity.RoomSeats;
import com.bandup.modules.room.enumType.RoomKind;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** "Active" is a stay that has not ended. */
public interface RoomMemberRepository extends JpaRepository<RoomMember, UUID> {
    @Query(
            "SELECT m FROM RoomMember m WHERE m.roomId = :roomId AND m.userId = :userId AND m.leftAt IS NULL")
    Optional<RoomMember> findActive(UUID roomId, UUID userId);

    @Query(
            "SELECT m FROM RoomMember m WHERE m.roomId = :roomId AND m.leftAt IS NULL ORDER BY m.joinedAt, m.id")
    List<RoomMember> findActive(UUID roomId);

    /** Everybody in an open alley. */
    @Query(
            """
            SELECT m FROM RoomMember m, Room r
            WHERE r.id = m.roomId AND r.kind = ALLEY AND r.status = OPEN AND m.leftAt IS NULL
            """)
    List<RoomMember> findStrolling();

    /** Who was in an alley is forgotten after a while. */
    @Modifying
    @Query(
            """
            DELETE FROM RoomMember m
            WHERE m.leftAt < :before
              AND m.roomId IN (SELECT r.id FROM Room r WHERE r.kind = ALLEY)
            """)
    void forgetStrolls(Instant before);

    /**
     * Whether a socket may listen: a member of an open room of this kind. Asked for every socket
     * once a minute.
     */
    @Query(
            """
            SELECT count(m) > 0 FROM RoomMember m, Room r
            WHERE r.id = m.roomId AND r.status = OPEN AND r.kind = :kind
              AND m.roomId = :roomId AND m.userId = :userId AND m.leftAt IS NULL
            """)
    boolean isActive(UUID roomId, UUID userId, RoomKind kind);

    /** Study rooms only. */
    @Query(
            """
            SELECT count(m) FROM RoomMember m, Room r
            WHERE r.id = m.roomId AND r.kind = STUDY AND m.userId = :userId AND m.leftAt IS NULL
            """)
    int countActiveOf(UUID userId);

    @Query(
            """
            SELECT m.roomId, count(m)
            FROM RoomMember m WHERE m.roomId IN :roomIds AND m.leftAt IS NULL GROUP BY m.roomId
            """)
    List<RoomSeats> countActive(Collection<UUID> roomIds);

    /** Rooms one of the two runs with the other one in it. */
    @Query(
            """
            SELECT m FROM RoomMember m, Room r
            WHERE r.id = m.roomId AND r.status = OPEN AND m.leftAt IS NULL
              AND (r.hostId = :a AND m.userId = :b OR r.hostId = :b AND m.userId = :a)
            """)
    List<RoomMember> findTogether(UUID a, UUID b);

    @Query(
            "SELECT min(m.joinedAt) FROM RoomMember m WHERE m.roomId = :roomId AND m.userId = :userId")
    Instant firstJoined(UUID roomId, UUID userId);

    /** From when on they read the chat: in an alley only while they are there this time. */
    @Query(
            """
            SELECT min(m.joinedAt) FROM RoomMember m, Room r
            WHERE r.id = m.roomId AND m.roomId = :roomId AND m.userId = :userId
              AND (r.kind = STUDY OR m.leftAt IS NULL)
            """)
    Instant readsFrom(UUID roomId, UUID userId);

    @Modifying
    @Query(
            "UPDATE RoomMember m SET m.lastSeenAt = :now WHERE m.roomId = :roomId AND m.userId IN :userIds AND m.leftAt IS NULL")
    void touch(UUID roomId, Collection<UUID> userIds, Instant now);

    /** Never back to an older one. */
    @Modifying
    @Query(
            """
            UPDATE RoomMember m SET m.lastReadId = :messageId
            WHERE m.roomId = :roomId AND m.userId = :userId AND m.leftAt IS NULL
              AND (m.lastReadId IS NULL OR m.lastReadId < :messageId)
            """)
    void markRead(UUID roomId, UUID userId, UUID messageId);

    @Modifying
    @Query("UPDATE RoomMember m SET m.leftAt = :now WHERE m.roomId = :roomId AND m.leftAt IS NULL")
    void endAll(UUID roomId, Instant now);

    @Query(
            """
            SELECT count(DISTINCT m.userId) FROM RoomMember m, Room r
            WHERE r.id = m.roomId AND r.kind = STUDY AND m.leftAt IS NULL
            """)
    int countPeople();
}
