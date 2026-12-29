package com.bandup.modules.room.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.infrastructure.ratelimit.RateLimit;
import com.bandup.infrastructure.ratelimit.RateLimiter;
import com.bandup.infrastructure.video.VideoProvider;
import com.bandup.infrastructure.video.VideoProvider.Admission;
import com.bandup.infrastructure.video.VideoProvider.Incoming;
import com.bandup.infrastructure.video.VideoProvider.Layer;
import com.bandup.infrastructure.video.VideoProvider.Outgoing;
import com.bandup.infrastructure.video.VideoProvider.Place;
import com.bandup.infrastructure.video.VideoUnavailableException;
import com.bandup.modules.community.api.CommunityApi;
import com.bandup.modules.room.dto.request.CloseMediaRequest;
import com.bandup.modules.room.dto.request.PublishRequest;
import com.bandup.modules.room.dto.request.SdpRequest;
import com.bandup.modules.room.dto.request.SeatRequest;
import com.bandup.modules.room.dto.request.SubscribeRequest;
import com.bandup.modules.room.dto.request.ViewQualityRequest;
import com.bandup.modules.room.dto.response.CallPersonResponse;
import com.bandup.modules.room.dto.response.CallResponse;
import com.bandup.modules.room.dto.response.CallSeatResponse;
import com.bandup.modules.room.dto.response.CloseMediaResponse;
import com.bandup.modules.room.dto.response.PublishResponse;
import com.bandup.modules.room.dto.response.SubscribeResponse;
import com.bandup.modules.room.dto.response.ViewQualityResponse;
import com.bandup.modules.room.entity.CallHidden;
import com.bandup.modules.room.entity.CallOffer;
import com.bandup.modules.room.entity.CallSeat;
import com.bandup.modules.room.entity.CallTrack;
import com.bandup.modules.room.entity.CallView;
import com.bandup.modules.room.entity.StudyTimer;
import com.bandup.modules.room.enumType.CallEnd;
import com.bandup.modules.room.enumType.CallMode;
import com.bandup.modules.room.enumType.CallQuality;
import com.bandup.modules.room.enumType.CallSource;
import com.bandup.modules.room.enumType.RoomPart;
import com.bandup.modules.room.exception.RoomError;
import com.bandup.modules.room.mapper.CallMapper;
import com.bandup.modules.room.policy.AlleyPolicy;
import com.bandup.modules.room.policy.CallPolicy;
import com.bandup.modules.room.repository.CallHiddenRepository;
import com.bandup.modules.room.repository.CallLockRepository;
import com.bandup.modules.room.repository.CallSeatRepository;
import com.bandup.modules.room.repository.CallTrackRepository;
import com.bandup.modules.room.repository.CallViewRepository;
import com.bandup.modules.room.repository.RoomMemberRepository;
import com.bandup.modules.room.repository.StudyTimerRepository;
import com.bandup.modules.room.service.AlleyLockService;
import com.bandup.modules.room.service.AlleyWalkService;
import com.bandup.modules.room.service.CallBudgetService;
import com.bandup.modules.room.service.CallExitService;
import com.bandup.modules.room.service.CallService;
import com.bandup.modules.room.service.RoomAccessService;
import com.bandup.modules.room.service.RoomLiveService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.extern.slf4j.Slf4j;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.function.Supplier;
import java.util.stream.Collectors;

/** Asks the provider between two transactions, and checks afterwards that it still holds. */
@Slf4j
@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class CallServiceImpl implements CallService {
    private static final RateLimit ENTER_LIMIT = new RateLimit("call-enter", 20, 400);
    private static final RateLimit MEDIA_LIMIT = new RateLimit("call-media", 240, 30_000);

    CallSeatRepository seats;
    CallTrackRepository tracks;
    CallViewRepository views;
    CallHiddenRepository hidden;
    CallLockRepository locks;
    RoomMemberRepository members;
    StudyTimerRepository timers;
    RoomAccessService access;
    CallExitService exits;
    CallBudgetService budget;
    RoomLiveService live;
    CommunityApi community;
    CallMapper mapper;
    CallPolicy policy;
    AlleyPolicy alleys;
    AlleyWalkService walks;
    AlleyLockService silenced;
    VideoProvider video;
    RateLimiter limiter;
    TransactionTemplate transaction;

    @Override
    @Transactional(readOnly = true)
    public CallResponse get(UUID actorId, UUID roomId) {
        access.inside(actorId, roomId);
        var now = Instant.now();
        var blocked = community.blocked(actorId);
        var out = hidden.findHidden(actorId);
        var sent =
                tracks.findOpenIn(roomId).stream()
                        .collect(Collectors.groupingBy(CallTrack::getSeatId));
        var inside =
                seats.findTakenIn(roomId).stream()
                        .filter(seat -> !blocked.contains(seat.getUserId()))
                        .toList();
        return new CallResponse(
                budget.mode(now),
                CallPolicy.quality(CallSource.CAMERA, CallQuality.HIGH, focusing(roomId)),
                budget.minutesLeft(actorId, now),
                policy.people(),
                policy.cameras(),
                inside.stream()
                        .filter(seat -> seat.getUserId().equals(actorId))
                        .map(CallSeat::getId)
                        .findFirst()
                        .orElse(null),
                inside.stream()
                        .map(seat -> {
                            boolean me = seat.getUserId().equals(actorId);
                            boolean away = out.contains(seat.getUserId());
                            return new CallPersonResponse(
                                    seat.getUserId(),
                                    me,
                                    away,
                                    sent.getOrDefault(seat.getId(), List.of()).stream()
                                            // Their own page also has to know what it began.
                                            .filter(track -> me || track.isLive() && !away)
                                            .map(mapper::toResponse)
                                            .toList());
                        })
                        .toList());
    }

    @Override
    public CallSeatResponse enter(UUID actorId, UUID roomId, String cookie) {
        UUID seatId;
        try {
            seatId = transaction.execute(status -> takeSeat(actorId, roomId, cookie));
        } catch (DataIntegrityViolationException e) {
            // Two pages entered two rooms at the same moment. The other one has it.
            throw lost();
        }
        Admission admission;
        try {
            admission = video.admit();
        } catch (VideoUnavailableException e) {
            transaction.executeWithoutResult(status ->
                    seats.findById(seatId).ifPresent(seat -> exits.leave(seat, CallEnd.FAILED)));
            throw unavailable(e);
        }
        boolean kept =
                transaction.execute(status -> {
                    var seat = seats.findById(seatId).filter(CallSeat::isTaken);
                    seat.ifPresent(taken -> taken.setLine(admission.line()));
                    return seat.isPresent();
                });
        if (!kept) throw lost();
        return new CallSeatResponse(
                seatId,
                policy.silence().toSeconds(),
                admission.iceServers().stream().map(mapper::toResponse).toList());
    }

    private UUID takeSeat(UUID actorId, UUID roomId, String cookie) {
        access.insideLocked(actorId, roomId);
        // Reports alone leave the ears open.
        if (locks.findById(actorId).filter(lock -> !lock.isAutomatic()).isPresent())
            throw new ApiException(RoomError.CALL_LOCKED, null);
        var now = Instant.now();
        requireOn(now);
        long others =
                seats.findTakenIn(roomId).stream()
                        .filter(seat -> !seat.getUserId().equals(actorId))
                        .count();
        if (others >= policy.people())
            throw new ApiException(RoomError.CALL_FULL, Map.of("limit", policy.people()));
        limiter.check(ENTER_LIMIT, actorId);
        exits.leave(actorId, CallEnd.MOVED);
        var seat = seats.saveAndFlush(new CallSeat(roomId, actorId, cookie, now));
        live.changed(roomId, RoomPart.CALL);
        return seat.getId();
    }

    @Override
    @Transactional
    public void leave(SeatRequest at) {
        // Gone already is what they wanted.
        seats.findById(at.seatId())
                .filter(seat -> seat.belongsTo(at.userId(), at.cookie()))
                .ifPresent(seat -> exits.leave(seat, CallEnd.LEFT));
    }

    @Override
    @Transactional
    public void beat(SeatRequest at) {
        int touched =
                seats.touch(
                        at.seatId(),
                        at.roomId(),
                        at.userId(),
                        CallSeat.hash(at.cookie()),
                        Instant.now());
        if (touched == 0) throw lost();
    }

    @Override
    public PublishResponse publish(SeatRequest at, PublishRequest request) {
        var started = transaction.execute(status -> startTracks(at, request));
        String sdp;
        try {
            sdp =
                    video.publish(
                            started.line(),
                            request.sdp(),
                            started.tracks().stream()
                                    .map(track ->
                                            new Outgoing(track.getMid(), track.getId().toString()))
                                    .toList());
        } catch (VideoUnavailableException e) {
            transaction.executeWithoutResult(status ->
                    tracks.findAllById(ids(started.tracks()))
                            .forEach(track -> track.close(Instant.now())));
            throw unavailable(e);
        }
        boolean kept =
                transaction.execute(status -> {
                    var stopped =
                            tracks.findAllById(ids(started.tracks())).stream()
                                    .filter(track -> !track.isOpen())
                                    .toList();
                    // Stopped while it was on its way, so the provider may have missed that.
                    exits.stop(stopped);
                    return stopped.isEmpty();
                });
        if (!kept) throw lost();
        return new PublishResponse(sdp, started.tracks().stream().map(mapper::toResponse).toList());
    }

    private record Started(String line, List<CallTrack> tracks) {}

    private Started startTracks(SeatRequest at, PublishRequest request) {
        var room = access.insideLocked(at.userId(), at.roomId());
        if (!room.isStudy()) silenced.requireOpen(at.userId());
        var seat = seat(at);
        limiter.check(MEDIA_LIMIT, at.userId());
        var now = Instant.now();
        var sources =
                request.tracks().stream()
                        .map(PublishRequest.Track::source)
                        .collect(Collectors.toSet());
        if (sources.size() < request.tracks().size())
            throw new ApiException(CommonError.INVALID_REQUEST, null);
        requireOn(now);
        if (sources.stream().anyMatch(CallSource::isVideo)) {
            if (!room.isStudy()) throw new ApiException(RoomError.CALL_AUDIO_ONLY, null);
            requirePictures(at.userId(), now);
        }
        var open = tracks.findOpenIn(at.roomId());
        requireRoom(open, seat, sources);
        exits.stop(
                open.stream()
                        .filter(track ->
                                track.getSeatId().equals(seat.getId())
                                        && sources.contains(track.getSource()))
                        .toList());
        tracks.flush();
        return new Started(
                seat.getLine(),
                tracks.saveAll(
                        request.tracks().stream()
                                .map(track ->
                                        new CallTrack(
                                                seat.getId(),
                                                track.source(),
                                                track.mid(),
                                                track.source() == CallSource.MIC,
                                                now))
                                .toList()));
    }

    private void requireRoom(List<CallTrack> open, CallSeat seat, Set<CallSource> sources) {
        var others =
                open.stream()
                        .filter(track -> !track.getSeatId().equals(seat.getId()))
                        .collect(
                                Collectors.groupingBy(CallTrack::getSource, Collectors.counting()));
        if (sources.contains(CallSource.CAMERA)
                && others.getOrDefault(CallSource.CAMERA, 0L) >= policy.cameras())
            throw new ApiException(RoomError.CALL_CAMERAS_FULL, Map.of("limit", policy.cameras()));
        if (sources.contains(CallSource.SCREEN) && others.containsKey(CallSource.SCREEN))
            throw new ApiException(RoomError.CALL_SCREEN_TAKEN, null);
    }

    private void requireOn(Instant now) {
        if (budget.mode(now) == CallMode.OFF) throw new ApiException(RoomError.CALL_PAUSED, null);
    }

    private void requirePictures(UUID userId, Instant now) {
        if (budget.mode(now) != CallMode.FULL)
            throw new ApiException(RoomError.CALL_AUDIO_ONLY, null);
        if (budget.minutesLeft(userId, now) == 0)
            throw new ApiException(
                    RoomError.CALL_MINUTES_USED, Map.of("limit", policy.videoMinutes()));
    }

    @Override
    @Transactional
    public void setMuted(SeatRequest at, UUID trackId, boolean muted) {
        var seat = seat(at);
        tracks.findById(trackId)
                .filter(track -> track.getSeatId().equals(seat.getId()) && track.isOpen())
                .orElseThrow(CallServiceImpl::notFound)
                .flows(muted);
        live.changed(at.roomId(), RoomPart.CALL);
    }

    @Override
    public SubscribeResponse subscribe(SeatRequest at, SubscribeRequest request) {
        var opened = transaction.execute(status -> openViews(at, request));
        if (opened.wanted().isEmpty()) return new SubscribeResponse(null, List.of());
        VideoProvider.Delivery delivery;
        try {
            delivery = video.subscribe(opened.line(), List.copyOf(opened.wanted().values()));
        } catch (VideoUnavailableException e) {
            closeQuietly(opened.wanted().keySet());
            throw unavailable(e);
        }
        // A place the provider has no media for comes without a mid.
        Map<String, String> mids = new HashMap<>();
        for (Place place : delivery.places())
            if (place.mid() != null) mids.put(place.name(), place.mid());
        return transaction.execute(status -> {
            var got = new ArrayList<SubscribeResponse.View>();
            var late = new ArrayList<CallView>();
            for (var view : views.findAllById(opened.wanted().keySet())) {
                String mid = mids.get(view.getTrackId().toString());
                view.setMid(mid);
                if (mid == null) view.close(Instant.now());
                else if (view.isOpen()) got.add(mapper.toResponse(view));
                else late.add(view);
            }
            exits.stopViews(late);
            return new SubscribeResponse(delivery.offer(), got);
        });
    }

    /**
     * @param wanted what to ask the provider for, by the id of its view
     */
    private record Opened(String line, Map<UUID, Incoming> wanted) {}

    private Opened openViews(SeatRequest at, SubscribeRequest request) {
        var room = access.insideLocked(at.userId(), at.roomId());
        var seat = seat(at);
        limiter.check(MEDIA_LIMIT, at.userId());
        var now = Instant.now();
        requireOn(now);
        var qualities =
                request.tracks().stream()
                        .collect(
                                Collectors.toMap(
                                        SubscribeRequest.Wanted::trackId,
                                        SubscribeRequest.Wanted::quality,
                                        (a, b) -> a));
        var out = unwanted(at.userId());
        var offers =
                tracks.findOffers(at.roomId(), qualities.keySet()).stream()
                        .filter(offer -> !out.contains(offer.userId()))
                        .filter(offer -> room.isStudy() || hears(at, offer.userId()))
                        .collect(Collectors.toMap(CallOffer::trackId, Function.identity()));
        if (offers.values().stream().anyMatch(offer -> offer.source().isVideo()))
            requirePictures(at.userId(), now);
        // Asked for twice: the page lost the first one.
        exits.stopViews(
                views.findOpen(seat.getId()).stream()
                        .filter(view -> offers.containsKey(view.getTrackId()))
                        .toList());
        views.flush();
        boolean focusing = focusing(at.roomId());
        Map<UUID, Incoming> wanted = new HashMap<>();
        for (var offer : offers.values()) {
            var quality =
                    CallPolicy.quality(offer.source(), qualities.get(offer.trackId()), focusing);
            var view = views.save(new CallView(seat.getId(), offer.trackId(), quality, now));
            wanted.put(view.getId(), incoming(offer, quality));
        }
        return new Opened(seat.getLine(), wanted);
    }

    /** Never their own, and nobody they hid or who is blocked in either direction. */
    private Set<UUID> unwanted(UUID userId) {
        var out = new HashSet<>(community.blocked(userId));
        out.addAll(hidden.findHidden(userId));
        out.add(userId);
        return out;
    }

    /** Asked again by the page a moment later, when one of them has only just come. */
    private boolean hears(SeatRequest at, UUID userId) {
        var apart = walks.apart(at.roomId(), at.userId(), userId);
        return apart != null && apart <= alleys.earshot();
    }

    private static Incoming incoming(CallOffer offer, CallQuality quality) {
        return new Incoming(
                offer.line(),
                offer.trackId().toString(),
                offer.source() == CallSource.CAMERA ? Layer.valueOf(quality.name()) : null);
    }

    private void closeQuietly(Set<UUID> viewIds) {
        transaction.executeWithoutResult(
                status -> views.findAllById(viewIds).forEach(view -> view.close(Instant.now())));
    }

    @Override
    public void answer(SeatRequest at, SdpRequest request) {
        String line =
                transaction.execute(status -> {
                    var seat = seat(at);
                    limiter.check(MEDIA_LIMIT, at.userId());
                    return seat.getLine();
                });
        orUnavailable(() -> {
            video.answer(line, request.sdp());
            return null;
        });
    }

    @Override
    public ViewQualityResponse setQuality(SeatRequest at, ViewQualityRequest request) {
        var quality =
                CallPolicy.quality(CallSource.CAMERA, request.quality(), focusing(at.roomId()));
        Map<CallView, CallOffer> changing = new HashMap<>();
        String line =
                transaction.execute(status -> {
                    var seat = seat(at);
                    limiter.check(MEDIA_LIMIT, at.userId());
                    var mine =
                            views.findOpen(seat.getId()).stream()
                                    .filter(view ->
                                            request.viewIds().contains(view.getId())
                                                    && view.getMid() != null
                                                    && view.getQuality() != quality)
                                    .collect(
                                            Collectors.toMap(
                                                    CallView::getTrackId, Function.identity()));
                    if (!mine.isEmpty())
                        tracks.findOffers(at.roomId(), mine.keySet()).stream()
                                .filter(offer -> offer.source() == CallSource.CAMERA)
                                .forEach(offer -> changing.put(mine.get(offer.trackId()), offer));
                    return seat.getLine();
                });
        changing.forEach((view, offer) -> {
            orUnavailable(() -> {
                video.prefer(line, view.getMid(), incoming(offer, quality));
                return null;
            });
            transaction.executeWithoutResult(status ->
                    views.findById(view.getId()).ifPresent(kept -> kept.setQuality(quality)));
        });
        return new ViewQualityResponse(quality);
    }

    @Override
    public CloseMediaResponse close(SeatRequest at, CloseMediaRequest request) {
        var mids = new HashSet<String>();
        var ownTracks = new ArrayList<UUID>();
        var ownViews = new ArrayList<UUID>();
        String line =
                transaction.execute(status -> {
                    var seat = seat(at);
                    limiter.check(MEDIA_LIMIT, at.userId());
                    var now = Instant.now();
                    tracks.findAllById(request.trackIds()).stream()
                            .filter(track -> track.getSeatId().equals(seat.getId()))
                            // The provider already ended those the server took away.
                            .filter(track -> track.getCut() == null)
                            .forEach(track -> {
                                mids.add(track.getMid());
                                ownTracks.add(track.getId());
                                views.findOpenOf(List.of(track.getId()))
                                        .forEach(view -> view.close(now));
                                track.close(now);
                            });
                    views.findAllById(request.viewIds()).stream()
                            .filter(view -> view.getSeatId().equals(seat.getId()))
                            .filter(view -> view.getCut() == null && view.getMid() != null)
                            .forEach(view -> {
                                mids.add(view.getMid());
                                ownViews.add(view.getId());
                                view.close(now);
                            });
                    if (!request.trackIds().isEmpty()) live.changed(at.roomId(), RoomPart.CALL);
                    return seat.getLine();
                });
        if (mids.isEmpty()) return new CloseMediaResponse(null);
        try {
            return new CloseMediaResponse(video.close(line, request.sdp(), mids));
        } catch (VideoUnavailableException e) {
            // Nobody sees them any more, so the provider has to stop them without the browser.
            transaction.executeWithoutResult(status -> {
                exits.stop(tracks.findAllById(ownTracks));
                exits.stopViews(views.findAllById(ownViews));
            });
            throw unavailable(e);
        }
    }

    @Override
    @Transactional
    public void silence(UUID actorId, UUID roomId, UUID userId, CallSource source) {
        access.hosted(actorId, roomId);
        var seat =
                seats.findTaken(userId)
                        .filter(taken -> taken.getRoomId().equals(roomId))
                        .orElseThrow(CallServiceImpl::notFound);
        exits.stop(
                tracks.findOpen(seat.getId()).stream()
                        .filter(track -> track.getSource() == source)
                        .toList());
        live.changed(roomId, RoomPart.CALL);
        live.tell(userId, "call-silenced", Map.of("seatId", seat.getId(), "source", source.name()));
    }

    @Override
    @Transactional
    public void hide(UUID actorId, UUID roomId, UUID userId) {
        access.insideLocked(actorId, roomId);
        if (actorId.equals(userId) || members.firstJoined(roomId, userId) == null) throw notFound();
        if (!hidden.existsById(new CallHidden.Key(actorId, userId)))
            hidden.save(new CallHidden(actorId, userId, Instant.now()));
        exits.hide(actorId, userId);
    }

    @Override
    @Transactional
    public void show(UUID actorId, UUID roomId, UUID userId) {
        access.inside(actorId, roomId);
        hidden.findById(new CallHidden.Key(actorId, userId)).ifPresent(hidden::delete);
    }

    /** Whoever left, was removed or opened another page has none. */
    private CallSeat seat(SeatRequest at) {
        access.inside(at.userId(), at.roomId());
        return seats.findById(at.seatId())
                .filter(CallSeat::isTaken)
                .filter(seat -> seat.getRoomId().equals(at.roomId()))
                .filter(seat -> seat.belongsTo(at.userId(), at.cookie()))
                .filter(seat -> seat.getLine() != null)
                .orElseThrow(CallServiceImpl::lost);
    }

    private boolean focusing(UUID roomId) {
        return timers.findByRoomId(roomId).filter(StudyTimer::isFocusing).isPresent();
    }

    private static List<UUID> ids(List<CallTrack> tracks) {
        return tracks.stream().map(CallTrack::getId).toList();
    }

    private static <T> T orUnavailable(Supplier<T> work) {
        try {
            return work.get();
        } catch (VideoUnavailableException e) {
            throw unavailable(e);
        }
    }

    private static ApiException unavailable(VideoUnavailableException e) {
        log.warn("The video provider failed: {}", e.getMessage());
        return new ApiException(RoomError.CALL_UNAVAILABLE, null);
    }

    private static ApiException lost() {
        return new ApiException(RoomError.CALL_SEAT_LOST, null);
    }

    private static ApiException notFound() {
        return new ApiException(CommonError.NOT_FOUND, null);
    }
}
