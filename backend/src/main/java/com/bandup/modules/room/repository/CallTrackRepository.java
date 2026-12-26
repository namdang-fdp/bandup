package com.bandup.modules.room.repository;

import com.bandup.modules.room.entity.CallOffer;
import com.bandup.modules.room.entity.CallPlace;
import com.bandup.modules.room.entity.CallTrack;

import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.UUID;

public interface CallTrackRepository extends JpaRepository<CallTrack, UUID> {
    @Query(
            "SELECT t FROM CallTrack t WHERE t.seatId = :seatId AND t.closedAt IS NULL ORDER BY t.id")
    List<CallTrack> findOpen(UUID seatId);

    @Query(
            """
            SELECT t FROM CallTrack t, CallSeat s
            WHERE s.id = t.seatId AND s.roomId = :roomId AND s.leftAt IS NULL AND t.closedAt IS NULL
            ORDER BY t.id
            """)
    List<CallTrack> findOpenIn(UUID roomId);

    /** Pictures of everybody, or of one person. */
    @Query(
            """
            SELECT t FROM CallTrack t, CallSeat s
            WHERE s.id = t.seatId AND t.closedAt IS NULL AND t.source <> MIC
              AND (:userId IS NULL OR s.userId = :userId)
            """)
    List<CallTrack> findPictures(UUID userId);

    @Query(
            """
            SELECT DISTINCT s.userId FROM CallTrack t, CallSeat s
            WHERE s.id = t.seatId AND t.closedAt IS NULL AND t.live AND t.source <> MIC
            """)
    List<UUID> findShowing();

    /** What others in this call may ask for. */
    @Query(
            """
            SELECT t.id, s.userId, s.line, t.source FROM CallTrack t, CallSeat s
            WHERE s.id = t.seatId AND s.roomId = :roomId AND s.leftAt IS NULL
              AND t.closedAt IS NULL AND t.live AND t.id IN :ids
            """)
    List<CallOffer> findOffers(UUID roomId, Collection<UUID> ids);

    @Query(
            """
            SELECT t.id, s.line, t.mid FROM CallTrack t, CallSeat s
            WHERE s.id = t.seatId AND t.cut = DUE AND t.closedAt > :after AND s.line IS NOT NULL
            """)
    List<CallPlace> findCutDue(Instant after, Limit limit);

    @Modifying
    @Query("UPDATE CallTrack t SET t.cut = DONE WHERE t.id IN :ids")
    void markCut(Collection<UUID> ids);
}
