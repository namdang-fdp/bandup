package com.bandup.modules.room.service.impl;

import com.bandup.infrastructure.realtime.RealtimeScheduler;
import com.bandup.infrastructure.video.VideoProvider;
import com.bandup.infrastructure.video.VideoUnavailableException;
import com.bandup.modules.room.entity.CallHearing;
import com.bandup.modules.room.entity.CallPlace;
import com.bandup.modules.room.entity.CallSeat;
import com.bandup.modules.room.entity.CallTrack;
import com.bandup.modules.room.entity.CallView;
import com.bandup.modules.room.enumType.CallCut;
import com.bandup.modules.room.enumType.CallEnd;
import com.bandup.modules.room.enumType.RoomPart;
import com.bandup.modules.room.policy.AlleyPolicy;
import com.bandup.modules.room.policy.CallPolicy;
import com.bandup.modules.room.policy.RoomSwitchPolicy;
import com.bandup.modules.room.repository.CallSeatRepository;
import com.bandup.modules.room.repository.CallTrackRepository;
import com.bandup.modules.room.repository.CallViewRepository;
import com.bandup.modules.room.repository.RoomRepository;
import com.bandup.modules.room.service.AlleyWalkService;
import com.bandup.modules.room.service.CallExitService;
import com.bandup.modules.room.service.RoomLiveService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.extern.slf4j.Slf4j;

import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Duration;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.Stream;

@Slf4j
@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class CallExitServiceImpl implements CallExitService {
    /** By then the provider has dropped a line without media by itself. */
    private static final Duration WORTH_CUTTING = Duration.ofHours(1);

    private static final Limit AT_ONCE = Limit.of(500);

    CallSeatRepository seats;
    CallTrackRepository tracks;
    CallViewRepository views;
    RoomRepository rooms;
    CallPolicy policy;
    AlleyPolicy alleys;
    AlleyWalkService walks;
    RoomSwitchPolicy switches;
    RoomLiveService live;
    VideoProvider video;
    RealtimeScheduler scheduler;
    TransactionTemplate transaction;

    @Override
    @Transactional
    public void leave(CallSeat seat, CallEnd reason) {
        if (!seat.isTaken()) return;
        seat.leave(Instant.now());
        // Flushed, because a person who moves takes the next seat in the same transaction.
        seats.saveAndFlush(seat);
        stop(tracks.findOpen(seat.getId()));
        stopViews(views.findOpen(seat.getId()));
        live.changed(seat.getRoomId(), RoomPart.CALL);
        live.tell(seat.getUserId(), "call-ended", Map.of("seatId", seat.getId(), "reason", reason));
    }

    @Override
    @Transactional
    public void leave(UUID roomId, UUID userId, CallEnd reason) {
        seats.findTaken(userId)
                .filter(seat -> seat.getRoomId().equals(roomId))
                .ifPresent(seat -> leave(seat, reason));
    }

    @Override
    @Transactional
    public void leave(UUID userId, CallEnd reason) {
        seats.findTaken(userId).ifPresent(seat -> leave(seat, reason));
    }

    @Override
    @Transactional
    public void leaveAll(UUID roomId, CallEnd reason) {
        seats.findTakenIn(roomId).forEach(seat -> leave(seat, reason));
    }

    @Override
    @Transactional
    public void signOut(UUID userId, String cookie) {
        seats.findTaken(userId)
                .filter(seat -> seat.belongsTo(userId, cookie))
                .ifPresent(seat -> leave(seat, CallEnd.LEFT));
    }

    @Override
    @Transactional
    public void separate(UUID a, UUID b) {
        hide(a, b);
        hide(b, a);
    }

    /** With the room locked, so a request that is about to open one of them is seen here. */
    @Override
    @Transactional
    public void hide(UUID viewerId, UUID senderId) {
        seats.findTaken(viewerId)
                .ifPresent(seat -> {
                    rooms.findLockedById(seat.getRoomId());
                    stopViews(views.findOpenBetween(viewerId, senderId));
                    live.changed(seat.getRoomId(), RoomPart.CALL);
                });
    }

    @Override
    @Transactional
    public void silence(UUID userId) {
        seats.findTaken(userId)
                .ifPresent(seat -> {
                    var room = rooms.findLockedById(seat.getRoomId());
                    if (room.filter(found -> !found.isStudy()).isEmpty()) return;
                    stop(tracks.findOpen(seat.getId()));
                    live.changed(seat.getRoomId(), RoomPart.CALL);
                });
    }

    @Override
    @Transactional
    public void stop(Collection<CallTrack> stopped) {
        if (stopped.isEmpty()) return;
        var now = Instant.now();
        stopped.forEach(track -> {
            track.close(now);
            track.setCut(CallCut.DUE);
        });
        tracks.saveAll(stopped);
        // Nothing arrives there any more, so the viewers tidy up by themselves.
        var orphans = views.findOpenOf(stopped.stream().map(CallTrack::getId).toList());
        orphans.forEach(view -> view.close(now));
        views.saveAll(orphans);
        cutSoon();
    }

    @Override
    @Transactional
    public void stopViews(Collection<CallView> stopped) {
        if (stopped.isEmpty()) return;
        var now = Instant.now();
        stopped.forEach(view -> {
            view.close(now);
            view.setCut(CallCut.DUE);
        });
        views.saveAll(stopped);
        cutSoon();
    }

    /** Nobody waits for the provider within a transaction. */
    private void cutSoon() {
        TransactionSynchronizationManager.registerSynchronization(
                new TransactionSynchronization() {
                    @Override
                    public void afterCommit() {
                        scheduler.at(Instant.now(), CallExitServiceImpl.this::cut);
                    }
                });
    }

    @Override
    @Transactional
    public void leaveClosed() {
        seats.findTaken().stream()
                .filter(seat -> !switches.calling(seat.getUserId()))
                .forEach(seat -> leave(seat, CallEnd.PAUSED));
    }

    @Override
    public void cut() {
        var after = Instant.now().minus(WORTH_CUTTING);
        var sent = tracks.findCutDue(after, AT_ONCE);
        var got = views.findCutDue(after, AT_ONCE);
        var lines =
                Stream.concat(sent.stream(), got.stream())
                        .collect(Collectors.groupingBy(CallPlace::line));
        lines.forEach((line, places) -> {
            if (cut(line, places)) done(places, sent);
        });
    }

    private boolean cut(String line, List<CallPlace> places) {
        try {
            video.cut(line, places.stream().map(CallPlace::mid).collect(Collectors.toSet()));
            return true;
        } catch (VideoUnavailableException e) {
            // Still due, so the next sweep tries again.
            log.warn("The video provider did not end {} places: {}", places.size(), e.getMessage());
            return false;
        }
    }

    private void done(List<CallPlace> places, List<CallPlace> sent) {
        var ids = places.stream().map(CallPlace::id).toList();
        transaction.executeWithoutResult(status -> {
            if (places.stream().anyMatch(sent::contains)) tracks.markCut(ids);
            if (!sent.containsAll(places)) views.markCut(ids);
        });
    }

    /** Whoever is about to open one meanwhile is found the next time. */
    @Override
    @Transactional
    public void leaveBehind() {
        var far =
                views.findStrolling().stream()
                        .filter(hearing -> {
                            var apart =
                                    walks.apart(
                                            hearing.roomId(),
                                            hearing.viewerId(),
                                            hearing.senderId());
                            return apart != null && apart > alleys.earshot();
                        })
                        .map(CallHearing::viewId)
                        .toList();
        if (!far.isEmpty()) stopViews(views.findAllById(far));
    }

    @Override
    @Transactional
    public void leaveSilent(Instant now) {
        seats.findSilent(now.minus(policy.silence()), AT_ONCE)
                .forEach(seat -> leave(seat, CallEnd.SILENT));
    }
}
