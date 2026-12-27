package com.bandup.modules.room.service.impl;

import com.bandup.infrastructure.video.VideoProvider;
import com.bandup.infrastructure.video.VideoProvider.Incoming;
import com.bandup.infrastructure.video.VideoProvider.Layer;
import com.bandup.infrastructure.video.VideoUnavailableException;
import com.bandup.modules.control.api.ControlApi;
import com.bandup.modules.identity.api.IdentityApi;
import com.bandup.modules.room.dto.response.CallBudgetResponse;
import com.bandup.modules.room.entity.CallFlow;
import com.bandup.modules.room.entity.CallMeasure;
import com.bandup.modules.room.entity.CallMinutes;
import com.bandup.modules.room.entity.CallSeat;
import com.bandup.modules.room.entity.CallTrack;
import com.bandup.modules.room.entity.CallView;
import com.bandup.modules.room.entity.StudyTimer;
import com.bandup.modules.room.enumType.CallEnd;
import com.bandup.modules.room.enumType.CallKind;
import com.bandup.modules.room.enumType.CallMode;
import com.bandup.modules.room.enumType.CallQuality;
import com.bandup.modules.room.enumType.RoomPart;
import com.bandup.modules.room.policy.CallPolicy;
import com.bandup.modules.room.repository.CallMeasureRepository;
import com.bandup.modules.room.repository.CallMinutesRepository;
import com.bandup.modules.room.repository.CallSeatRepository;
import com.bandup.modules.room.repository.CallTrackRepository;
import com.bandup.modules.room.repository.CallUsageRepository;
import com.bandup.modules.room.repository.CallViewRepository;
import com.bandup.modules.room.repository.StudyTimerRepository;
import com.bandup.modules.room.service.CallBudgetService;
import com.bandup.modules.room.service.CallExitService;
import com.bandup.modules.room.service.RoomLiveService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.extern.slf4j.Slf4j;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.Collection;
import java.util.EnumMap;
import java.util.HashSet;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class CallBudgetServiceImpl implements CallBudgetService {
    CallSeatRepository seats;
    CallTrackRepository tracks;
    CallViewRepository views;
    CallUsageRepository usage;
    CallMeasureRepository measures;
    CallMinutesRepository minutes;
    StudyTimerRepository timers;
    CallExitService exits;
    RoomLiveService live;
    CallPolicy policy;
    IdentityApi identity;
    ControlApi control;
    VideoProvider video;
    TransactionTemplate transaction;

    @Override
    @Transactional(readOnly = true)
    public CallMode mode(Instant now) {
        return budget(now).mode();
    }

    @Override
    @Transactional(readOnly = true)
    public CallBudgetResponse budget(Instant now) {
        var month = CallPolicy.month(now);
        long estimated = usage.sumSince(month.atStartOfDay(ZoneOffset.UTC).toInstant());
        var measured = measures.findById(month).map(CallMeasure::getBytes);
        long videoCap = cap(ControlApi.CALL_VIDEO_GB);
        long audioCap = cap(ControlApi.CALL_AUDIO_GB);
        return new CallBudgetResponse(
                month,
                // A wrong estimate or a wrong measurement alone cannot let the month run over.
                CallPolicy.mode(Math.max(estimated, measured.orElse(0L)), videoCap, audioCap),
                estimated,
                measured.orElse(null),
                videoCap,
                audioCap);
    }

    private long cap(String setting) {
        return control.amount(setting).orElseThrow().longValueExact() * CallPolicy.GB;
    }

    @Override
    @Transactional(readOnly = true)
    public int minutesLeft(UUID userId, Instant now) {
        int used =
                minutes.findById(new CallMinutes.Key(userId, today(userId, now)))
                        .map(CallMinutes::getMinutes)
                        .orElse(0);
        return Math.max(0, policy.videoMinutes() - used);
    }

    private LocalDate today(UUID userId, Instant now) {
        return LocalDate.ofInstant(now, identity.timeZone(userId));
    }

    @Override
    @Transactional
    public void meter(Instant now) {
        var flows = views.findFlowing();
        count(flows, now);
        Set<UUID> watching =
                flows.stream()
                        .filter(flow -> flow.source().isVideo())
                        .map(CallFlow::userId)
                        .collect(Collectors.toCollection(HashSet::new));
        watching.addAll(tracks.findShowing());
        for (UUID userId : watching) {
            minutes.addOne(userId, today(userId, now));
            if (minutesLeft(userId, now) == 0) endPictures(userId);
        }
        switch (mode(now)) {
            case FULL -> {}
            case AUDIO_ONLY -> endPictures(null);
            case OFF -> seats.findTaken().forEach(seat -> exits.leave(seat, CallEnd.PAUSED));
        }
    }

    private void count(Collection<CallFlow> flows, Instant now) {
        var focusing = focusing(flows.stream().map(CallFlow::roomId).toList());
        var bytes = new EnumMap<CallKind, Long>(CallKind.class);
        for (var flow : flows)
            bytes.merge(
                    flow.source().isVideo() ? CallKind.VIDEO : CallKind.AUDIO,
                    CallPolicy.bytes(
                            flow.source(),
                            flow.quality(),
                            focusing.contains(flow.roomId()),
                            policy.meter()),
                    Long::sum);
        bytes.forEach((kind, sum) -> usage.add(now.truncatedTo(ChronoUnit.HOURS), kind, sum));
    }

    /** Of one person, or of everybody for null. */
    private void endPictures(UUID userId) {
        var shown = tracks.findPictures(userId);
        exits.stop(shown);
        var touched =
                shown.stream()
                        .map(CallTrack::getSeatId)
                        .collect(Collectors.toCollection(HashSet::new));
        if (userId != null) {
            var watched = views.findPictures(userId);
            exits.stopViews(watched);
            watched.forEach(view -> touched.add(view.getSeatId()));
        }
        seats.findAllById(touched).stream()
                .map(CallSeat::getRoomId)
                .distinct()
                .forEach(roomId -> live.changed(roomId, RoomPart.CALL));
    }

    private Set<UUID> focusing(Collection<UUID> roomIds) {
        return new HashSet<>(roomIds)
                .stream()
                        .filter(roomId ->
                                timers.findByRoomId(roomId)
                                        .filter(StudyTimer::isFocusing)
                                        .isPresent())
                        .collect(Collectors.toSet());
    }

    @Override
    public void measure(Instant now) {
        var month = CallPolicy.month(now);
        try {
            var bytes = video.measuredBytes(month.atStartOfDay(ZoneOffset.UTC).toInstant(), now);
            if (bytes.isPresent()) measures.save(new CallMeasure(month, bytes.getAsLong(), now));
        } catch (VideoUnavailableException e) {
            // The estimate alone holds the caps until then.
            log.warn("The video provider does not say what it counted: {}", e.getMessage());
        }
    }

    @Override
    public void soften() {
        var rooms = focusing(seats.findTaken().stream().map(CallSeat::getRoomId).toList());
        if (rooms.isEmpty()) return;
        for (var view : views.findSharp(rooms)) soften(view);
    }

    private void soften(CallView view) {
        var viewer = seats.findById(view.getSeatId()).orElseThrow();
        var track = tracks.findById(view.getTrackId()).orElseThrow();
        var sender = seats.findById(track.getSeatId()).orElseThrow();
        try {
            video.prefer(
                    viewer.getLine(),
                    view.getMid(),
                    new Incoming(sender.getLine(), track.getId().toString(), Layer.LOW));
        } catch (VideoUnavailableException e) {
            log.warn("The video provider kept a sharp picture: {}", e.getMessage());
            return;
        }
        transaction.executeWithoutResult(status ->
                views.findById(view.getId()).ifPresent(kept -> kept.setQuality(CallQuality.LOW)));
    }

    @Override
    @Transactional
    public void keep(Instant now) {
        seats.deleteOld(now.minus(policy.kept()));
        minutes.deleteOld(now.minus(policy.kept()).atZone(ZoneOffset.UTC).toLocalDate());
    }
}
