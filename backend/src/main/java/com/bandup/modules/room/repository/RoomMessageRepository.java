package com.bandup.modules.room.repository;

import com.bandup.modules.room.entity.RoomMessage;
import com.bandup.modules.room.entity.UnreadMessages;
import com.bandup.modules.room.enumType.RoomKind;

import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface RoomMessageRepository extends JpaRepository<RoomMessage, UUID> {
    Optional<RoomMessage> findByIdAndRoomId(UUID id, UUID roomId);

    Optional<RoomMessage> findByUserIdAndClientId(UUID userId, UUID clientId);

    /** Newest first. {@code hidden} holds people and messages and may not be empty. */
    @Query(
            """
            SELECT m FROM RoomMessage m
            WHERE m.roomId = :roomId AND m.id < :before AND m.createdAt >= :since
              AND m.userId NOT IN :hidden AND m.id NOT IN :hidden
            ORDER BY m.id DESC
            """)
    List<RoomMessage> findPage(
            UUID roomId, UUID before, Instant since, Collection<UUID> hidden, Limit limit);

    /** By room, for the rooms this learner is in. Rooms without anything new are left out. */
    @Query(
            """
            SELECT m.roomId, count(m) FROM RoomMessage m, RoomMember r
            WHERE r.roomId = m.roomId AND r.userId = :userId AND r.leftAt IS NULL
              AND m.userId <> :userId AND m.userId NOT IN :hidden AND m.deletedAt IS NULL
              AND m.createdAt >= r.joinedAt AND (r.lastReadId IS NULL OR m.id > r.lastReadId)
            GROUP BY m.roomId
            """)
    List<UnreadMessages> countUnread(UUID userId, Collection<UUID> hidden);

    /** Reactions go with them, and answers lose the reference. */
    @Modifying
    @Query(
            """
            DELETE FROM RoomMessage m
            WHERE m.createdAt < :before
              AND m.roomId IN (SELECT r.id FROM Room r WHERE r.kind = :kind)
            """)
    int deleteBefore(RoomKind kind, Instant before);
}
