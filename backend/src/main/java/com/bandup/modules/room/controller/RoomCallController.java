package com.bandup.modules.room.controller;

import com.bandup.common.config.ApiConfiguration;
import com.bandup.common.response.ApiResponse;
import com.bandup.common.security.SessionAuthenticator.Principal;
import com.bandup.modules.room.dto.request.CloseMediaRequest;
import com.bandup.modules.room.dto.request.PublishRequest;
import com.bandup.modules.room.dto.request.SdpRequest;
import com.bandup.modules.room.dto.request.SeatRequest;
import com.bandup.modules.room.dto.request.SilenceRequest;
import com.bandup.modules.room.dto.request.SubscribeRequest;
import com.bandup.modules.room.dto.request.TrackStateRequest;
import com.bandup.modules.room.dto.request.ViewQualityRequest;
import com.bandup.modules.room.dto.response.CallResponse;
import com.bandup.modules.room.dto.response.CallSeatResponse;
import com.bandup.modules.room.dto.response.CloseMediaResponse;
import com.bandup.modules.room.dto.response.PublishResponse;
import com.bandup.modules.room.dto.response.SubscribeResponse;
import com.bandup.modules.room.dto.response.ViewQualityResponse;
import com.bandup.modules.room.service.CallService;

import jakarta.validation.Valid;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;

/** The browser never talks to the video provider's API, so this passes its SDP on. */
@RestController
@RequestMapping(
        path = ApiConfiguration.V1 + "/rooms/{roomId}/call",
        version = ApiConfiguration.VERSION)
@PreAuthorize("isAuthenticated() and @roomSwitchPolicy.calling(principal.id())")
@Tag(name = "Room call", description = "Voice, camera and screen in a study room")
@io.swagger.v3.oas.annotations.responses.ApiResponse(
        responseCode = "401",
        description = "Invalid session")
@io.swagger.v3.oas.annotations.responses.ApiResponse(
        responseCode = "403",
        description =
                "Calls are switched off, NOT_HOST, CALL_LOCKED, or a write with a wrong Origin or CSRF token")
@io.swagger.v3.oas.annotations.responses.ApiResponse(
        responseCode = "404",
        description = "The reader is not in this room")
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class RoomCallController {
    CallService calls;

    private static SeatRequest seat(Authentication session, UUID roomId, UUID seatId) {
        return new SeatRequest(
                roomId,
                seatId,
                ((Principal) session.getPrincipal()).id(),
                (String) session.getCredentials());
    }

    @GetMapping
    @Operation(
            summary = "Read the call",
            description = "Who is in it and what they send. Load it again after a CALL change.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "The call now")
    public ApiResponse<CallResponse> get(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID roomId) {
        return ApiResponse.ok(calls.get(actor.id(), roomId));
    }

    @PostMapping("/seats")
    @Operation(
            summary = "Enter the call",
            description =
                    "A person has one seat, so another page of theirs loses its own. Microphone and camera start later.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "The seat and how to reach the video servers")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "409",
            description = "CALL_FULL, or CALL_SEAT_LOST when another page was faster")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "429",
            description = "Too many attempts")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "503",
            description = "CALL_PAUSED until next month, or CALL_UNAVAILABLE for now")
    public ApiResponse<CallSeatResponse> enter(
            @Parameter(hidden = true) Authentication session, @PathVariable UUID roomId) {
        return ApiResponse.ok(
                calls.enter(
                        ((Principal) session.getPrincipal()).id(),
                        roomId,
                        (String) session.getCredentials()));
    }

    @DeleteMapping("/seats/{seatId}")
    @Operation(summary = "Leave the call", description = "Fine to repeat.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "200", description = "Left")
    public ApiResponse<Void> leave(
            @Parameter(hidden = true) Authentication session,
            @PathVariable UUID roomId,
            @PathVariable UUID seatId) {
        calls.leave(seat(session, roomId, seatId));
        return ApiResponse.ok(null);
    }

    @PostMapping("/seats/{seatId}/beat")
    @Operation(
            summary = "Keep the seat",
            description = "At least every silenceSeconds, or the seat goes to somebody else.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "200", description = "Kept")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "409",
            description = "CALL_SEAT_LOST: enter again")
    public ApiResponse<Void> beat(
            @Parameter(hidden = true) Authentication session,
            @PathVariable UUID roomId,
            @PathVariable UUID seatId) {
        calls.beat(seat(session, roomId, seatId));
        return ApiResponse.ok(null);
    }

    @PostMapping("/seats/{seatId}/tracks")
    @Operation(
            summary = "Send a microphone, a camera or a screen",
            description =
                    "A second one of the same source replaces the first. Others hear of it once its state is set.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "The answer to the offer")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "400",
            description = "No offer, or one source twice")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "409",
            description =
                    "CALL_SEAT_LOST, CALL_CAMERAS_FULL, CALL_SCREEN_TAKEN, CALL_AUDIO_ONLY or CALL_MINUTES_USED")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "429",
            description = "Too many changes")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "503",
            description = "CALL_PAUSED or CALL_UNAVAILABLE")
    public ApiResponse<PublishResponse> publish(
            @Parameter(hidden = true) Authentication session,
            @PathVariable UUID roomId,
            @PathVariable UUID seatId,
            @Valid @RequestBody PublishRequest request) {
        return ApiResponse.ok(calls.publish(seat(session, roomId, seatId), request));
    }

    @PutMapping("/seats/{seatId}/tracks/{trackId}")
    @Operation(
            summary = "Mute or unmute an own track",
            description = "Call it first when media really flows. Before that nobody else sees it.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "200", description = "Set")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "409",
            description = "CALL_SEAT_LOST")
    public ApiResponse<Void> setMuted(
            @Parameter(hidden = true) Authentication session,
            @PathVariable UUID roomId,
            @PathVariable UUID seatId,
            @PathVariable UUID trackId,
            @Valid @RequestBody TrackStateRequest request) {
        calls.setMuted(seat(session, roomId, seatId), trackId, request.muted());
        return ApiResponse.ok(null);
    }

    @PostMapping("/seats/{seatId}/views")
    @Operation(
            summary = "Get what others send",
            description =
                    "Only tracks of this call, never of somebody hidden or blocked. The rest is left out.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "An offer to answer, and where each track is in it")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "409",
            description = "CALL_SEAT_LOST, CALL_AUDIO_ONLY or CALL_MINUTES_USED")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "429",
            description = "Too many changes")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "503",
            description = "CALL_PAUSED or CALL_UNAVAILABLE")
    public ApiResponse<SubscribeResponse> subscribe(
            @Parameter(hidden = true) Authentication session,
            @PathVariable UUID roomId,
            @PathVariable UUID seatId,
            @Valid @RequestBody SubscribeRequest request) {
        return ApiResponse.ok(calls.subscribe(seat(session, roomId, seatId), request));
    }

    @PutMapping("/seats/{seatId}/views")
    @Operation(
            summary = "Change how sharp cameras arrive",
            description = "While the room studies the answer is always LOW.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "What they get now")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "409",
            description = "CALL_SEAT_LOST")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "503",
            description = "CALL_UNAVAILABLE")
    public ApiResponse<ViewQualityResponse> setQuality(
            @Parameter(hidden = true) Authentication session,
            @PathVariable UUID roomId,
            @PathVariable UUID seatId,
            @Valid @RequestBody ViewQualityRequest request) {
        return ApiResponse.ok(calls.setQuality(seat(session, roomId, seatId), request));
    }

    @PostMapping("/seats/{seatId}/answer")
    @Operation(summary = "Answer the offer of the views")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "Media starts to flow")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "409",
            description = "CALL_SEAT_LOST")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "503",
            description = "CALL_UNAVAILABLE")
    public ApiResponse<Void> answer(
            @Parameter(hidden = true) Authentication session,
            @PathVariable UUID roomId,
            @PathVariable UUID seatId,
            @Valid @RequestBody SdpRequest request) {
        calls.answer(seat(session, roomId, seatId), request);
        return ApiResponse.ok(null);
    }

    @PostMapping("/seats/{seatId}/close")
    @Operation(
            summary = "Stop sending or getting something",
            description = "Unknown ids are left out.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "The answer to the offer")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "409",
            description = "CALL_SEAT_LOST")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "503",
            description = "CALL_UNAVAILABLE. The server ends them without the browser.")
    public ApiResponse<CloseMediaResponse> close(
            @Parameter(hidden = true) Authentication session,
            @PathVariable UUID roomId,
            @PathVariable UUID seatId,
            @Valid @RequestBody CloseMediaRequest request) {
        return ApiResponse.ok(calls.close(seat(session, roomId, seatId), request));
    }

    @PostMapping("/people/{userId}/silence")
    @Operation(
            summary = "Turn off somebody's microphone, camera or screen",
            description = "Only for the host. The person can turn it on again.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "200", description = "Off")
    public ApiResponse<Void> silence(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID roomId,
            @PathVariable UUID userId,
            @Valid @RequestBody SilenceRequest request) {
        calls.silence(actor.id(), roomId, userId, request.source());
        return ApiResponse.ok(null);
    }

    @PutMapping("/hidden/{userId}")
    @Operation(
            summary = "Hide somebody",
            description =
                    "The reader gets neither picture nor voice of them, in every room, until they show them again. Nobody is told.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "Hidden")
    public ApiResponse<Void> hide(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID roomId,
            @PathVariable UUID userId) {
        calls.hide(actor.id(), roomId, userId);
        return ApiResponse.ok(null);
    }

    @DeleteMapping("/hidden/{userId}")
    @Operation(summary = "Show somebody again")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "Shown")
    public ApiResponse<Void> show(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID roomId,
            @PathVariable UUID userId) {
        calls.show(actor.id(), roomId, userId);
        return ApiResponse.ok(null);
    }
}
