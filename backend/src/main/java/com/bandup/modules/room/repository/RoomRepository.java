package com.bandup.modules.room.repository;

import com.bandup.modules.room.entity.Room;
import com.bandup.modules.room.enumType.RoomKind;
import com.bandup.modules.room.enumType.RoomStatus;

import jakarta.persistence.LockModeType;

import org.springframework.data.domain.Limit;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface RoomRepository extends JpaRepository<Room, UUID> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<Room> findLockedById(UUID id);

    Optional<Room> findByCodeAndStatusAndKind(String code, RoomStatus status, RoomKind kind);

    boolean existsByCode(String code);

    int countByHostIdAndStatus(UUID hostId, RoomStatus status);

    @Query(
            """
            SELECT r FROM Room r, RoomMember m
            WHERE m.roomId = r.id AND m.userId = :userId AND m.leftAt IS NULL AND r.status = OPEN
              AND r.kind = STUDY
            ORDER BY r.lastActiveAt DESC, r.id
            """)
    List<Room> findJoined(UUID userId);

    @Query(
            """
            SELECT r.id FROM Room r
            WHERE r.status = OPEN AND r.kind = STUDY
              AND (r.hostId = :userId OR EXISTS (
                SELECT 1 FROM RoomMember m
                WHERE m.roomId = r.id AND m.userId = :userId AND m.leftAt IS NULL))
            """)
    List<UUID> findOpenOf(UUID userId);

    @Query(
            """
            SELECT r FROM Room r, RoomInvite i
            WHERE i.roomId = r.id AND i.userId = :userId AND i.expiresAt > :now
              AND r.status = OPEN AND r.kind = STUDY AND r.hostId NOT IN :hidden
            ORDER BY i.createdAt DESC
            """)
    List<Room> findInvited(UUID userId, Instant now, Collection<UUID> hidden);

    /** Neither collection may be empty. */
    @Query(
            """
            SELECT r FROM Room r
            WHERE r.status = OPEN AND r.kind = STUDY
              AND (r.privacy = PUBLIC OR r.privacy = FRIENDS AND r.hostId IN :friends)
              AND r.hostId NOT IN :hidden
              AND (lower(r.name) LIKE :text ESCAPE '!' OR lower(r.description) LIKE :text ESCAPE '!')
              AND NOT EXISTS (
                SELECT 1 FROM RoomMember m
                WHERE m.roomId = r.id AND m.userId = :userId AND m.leftAt IS NULL)
              AND NOT EXISTS (
                SELECT 1 FROM RoomBan b WHERE b.roomId = r.id AND b.userId = :userId)
              AND NOT EXISTS (
                SELECT 1 FROM RoomReport x
                WHERE x.roomId = r.id AND x.reporterId = :userId AND x.kind = ROOM)
            ORDER BY r.lastActiveAt DESC, r.id
            """)
    Page<Room> discover(
            UUID userId,
            Collection<UUID> friends,
            Collection<UUID> hidden,
            String text,
            Pageable page);

    @Query(
            "SELECT r.id FROM Room r WHERE r.kind = STUDY AND r.status = OPEN AND r.lastActiveAt < :before")
    List<UUID> findIdle(Instant before, Limit limit);

    @Query("SELECT r FROM Room r WHERE r.kind = ALLEY AND r.status = OPEN ORDER BY r.id")
    List<Room> findOpenAlleys();

    @Modifying
    @Query("UPDATE Room r SET r.lastActiveAt = :now WHERE r.id IN :ids")
    void touch(Collection<UUID> ids, Instant now);

    int countByKindAndStatus(RoomKind kind, RoomStatus status);

    @Query(
            """
            SELECT r FROM Room r
            WHERE r.kind = STUDY AND r.status = :status
              AND (lower(r.name) LIKE :text ESCAPE '!' OR lower(r.description) LIKE :text ESCAPE '!')
            ORDER BY r.lastActiveAt DESC, r.id
            """)
    Page<Room> search(RoomStatus status, String text, Pageable page);
}
