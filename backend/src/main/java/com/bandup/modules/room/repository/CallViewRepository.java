package com.bandup.modules.room.repository;

import com.bandup.modules.room.entity.CallFlow;
import com.bandup.modules.room.entity.CallHearing;
import com.bandup.modules.room.entity.CallPlace;
import com.bandup.modules.room.entity.CallView;

import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.UUID;

public interface CallViewRepository extends JpaRepository<CallView, UUID> {
    @Query("SELECT v FROM CallView v WHERE v.seatId = :seatId AND v.closedAt IS NULL")
    List<CallView> findOpen(UUID seatId);

    @Query("SELECT v FROM CallView v WHERE v.trackId IN :trackIds AND v.closedAt IS NULL")
    List<CallView> findOpenOf(Collection<UUID> trackIds);

    /** What one of these people gets from another one of them. */
    @Query(
            """
            SELECT v FROM CallView v, CallSeat viewer, CallTrack t, CallSeat sender
            WHERE viewer.id = v.seatId AND t.id = v.trackId AND sender.id = t.seatId
              AND v.closedAt IS NULL AND viewer.userId = :viewerId AND sender.userId = :senderId
            """)
    List<CallView> findOpenBetween(UUID viewerId, UUID senderId);

    @Query(
            """
            SELECT v FROM CallView v, CallSeat viewer, CallTrack t
            WHERE viewer.id = v.seatId AND t.id = v.trackId AND v.closedAt IS NULL
              AND t.source <> MIC AND viewer.userId = :userId
            """)
    List<CallView> findPictures(UUID userId);

    /** Cameras in the better quality within these rooms, which may not be empty. */
    @Query(
            """
            SELECT v FROM CallView v, CallSeat viewer, CallTrack t
            WHERE viewer.id = v.seatId AND t.id = v.trackId AND v.closedAt IS NULL
              AND v.mid IS NOT NULL AND t.source = CAMERA AND v.quality = HIGH
              AND viewer.roomId IN :roomIds
            """)
    List<CallView> findSharp(Collection<UUID> roomIds);

    /** Silence costs next to nothing, so it is left out. */
    @Query(
            """
            SELECT viewer.roomId, viewer.userId, t.source, v.quality
            FROM CallView v, CallSeat viewer, CallTrack t
            WHERE viewer.id = v.seatId AND t.id = v.trackId AND v.closedAt IS NULL
              AND v.mid IS NOT NULL AND NOT t.muted
            """)
    List<CallFlow> findFlowing();

    /** Everybody who hears somebody in an alley. */
    @Query(
            """
            SELECT v.id, viewer.roomId, viewer.userId, sender.userId
            FROM CallView v, CallSeat viewer, CallTrack t, CallSeat sender, Room r
            WHERE viewer.id = v.seatId AND t.id = v.trackId AND sender.id = t.seatId
              AND r.id = viewer.roomId AND r.kind = ALLEY AND v.closedAt IS NULL
            """)
    List<CallHearing> findStrolling();

    @Query(
            """
            SELECT v.id, viewer.line, v.mid FROM CallView v, CallSeat viewer
            WHERE viewer.id = v.seatId AND v.cut = DUE AND v.closedAt > :after
              AND viewer.line IS NOT NULL AND v.mid IS NOT NULL
            """)
    List<CallPlace> findCutDue(Instant after, Limit limit);

    @Modifying
    @Query("UPDATE CallView v SET v.cut = DONE WHERE v.id IN :ids")
    void markCut(Collection<UUID> ids);
}
