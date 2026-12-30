package com.bandup.modules.room.controller;

import com.bandup.common.config.ApiConfiguration;
import com.bandup.common.response.ApiResponse;
import com.bandup.common.response.PageResponse;
import com.bandup.common.security.SessionAuthenticator.Principal;
import com.bandup.modules.room.dto.request.JoinRoomRequest;
import com.bandup.modules.room.dto.request.ListRoomsRequest;
import com.bandup.modules.room.dto.request.SaveRoomRequest;
import com.bandup.modules.room.dto.request.TransferHostRequest;
import com.bandup.modules.room.dto.response.RoomCardResponse;
import com.bandup.modules.room.dto.response.RoomFeaturesResponse;
import com.bandup.modules.room.dto.response.RoomResponse;
import com.bandup.modules.room.service.RoomService;

import jakarta.validation.Valid;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springdoc.core.annotations.ParameterObject;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;

@RestController
@RequestMapping(path = ApiConfiguration.V1 + "/rooms", version = ApiConfiguration.VERSION)
@PreAuthorize("isAuthenticated() and @roomSwitchPolicy.open(principal.id())")
@Tag(name = "Rooms", description = "Study rooms: find, open, run and enter them")
@io.swagger.v3.oas.annotations.responses.ApiResponse(
        responseCode = "401",
        description = "Invalid session")
@io.swagger.v3.oas.annotations.responses.ApiResponse(
        responseCode = "403",
        description = "Rooms are switched off, or a write with a wrong Origin or CSRF token")
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class RoomController {
    RoomService rooms;

    @GetMapping("/features")
    @PreAuthorize("isAuthenticated()")
    @Operation(
            summary = "Read what is switched on",
            description =
                    "Always answers, so the web knows whether to show rooms, calls and others in the alley.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "The switches, and whether to listen for reminders")
    public ApiResponse<RoomFeaturesResponse> features(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor) {
        return ApiResponse.ok(rooms.features(actor.id()));
    }

    @GetMapping
    @Operation(
            summary = "List rooms",
            description =
                    "MINE and INVITED come whole. DISCOVER has pages of 20 with public rooms and those of friends, busy ones first. Rooms of learners with a block between them are left out.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "Rooms, with the page in meta")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "400",
            description = "Unknown view or page")
    public ApiResponse<List<RoomCardResponse>> list(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @Valid @ModelAttribute @ParameterObject ListRoomsRequest request) {
        var found = rooms.list(actor.id(), request);
        return ApiResponse.ok(
                found.getContent(),
                new PageResponse(request.page(), found.getSize(), found.getTotalElements()));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(
            summary = "Open a room",
            description = "The learner becomes its host and first member.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "201",
            description = "The new room")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "400",
            description = "Invalid name, description or number of seats")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "409",
            description = "Runs or is in too many rooms")
    public ApiResponse<RoomResponse> create(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @Valid @RequestBody SaveRoomRequest request) {
        return ApiResponse.ok(rooms.create(actor.id(), request));
    }

    @GetMapping("/codes/{code}")
    @Operation(
            summary = "Look up a room by its code",
            description =
                    "What a link shows before entering. Case, spaces and dashes do not matter.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "The room from outside")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "404",
            description = "No open room has this code")
    public ApiResponse<RoomCardResponse> preview(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable String code) {
        return ApiResponse.ok(rooms.preview(actor.id(), code));
    }

    @GetMapping("/{roomId}")
    @Operation(summary = "Read a room", description = "Only for members.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "The room")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "404",
            description = "Closed, unknown, or the reader is no member")
    public ApiResponse<RoomResponse> read(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID roomId) {
        return ApiResponse.ok(rooms.get(actor.id(), roomId));
    }

    @PutMapping("/{roomId}")
    @Operation(
            summary = "Change a room",
            description = "Only the host. A stricter privacy does not send anybody away.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "The room")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "400",
            description = "Invalid name, description or number of seats")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "404",
            description = "Not a member")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "409",
            description = "More members than seats")
    public ApiResponse<RoomResponse> update(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID roomId,
            @Valid @RequestBody SaveRoomRequest request) {
        return ApiResponse.ok(rooms.update(actor.id(), roomId, request));
    }

    @DeleteMapping("/{roomId}")
    @Operation(
            summary = "Close a room",
            description = "Only the host. Everybody leaves, and it does not open again.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "Closed")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "404",
            description = "Not a member")
    public ApiResponse<Void> close(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID roomId) {
        rooms.close(actor.id(), roomId);
        return ApiResponse.ok(null);
    }

    @PostMapping("/{roomId}/join")
    @Operation(
            summary = "Enter a room",
            description =
                    "A private room asks for its code or an invitation. In a full public room the guest who has been away longest, and at least a day, loses the seat. Entering again changes nothing.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "The room")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "403",
            description = "ROOM_BANNED, or ROOM_FRIENDS_ONLY for somebody with the code")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "404",
            description = "Closed, unknown or not open to this learner")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "409",
            description = "The room is full, or the learner is in too many")
    public ApiResponse<RoomResponse> join(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID roomId,
            @Valid @RequestBody JoinRoomRequest request) {
        return ApiResponse.ok(rooms.join(actor.id(), roomId, request.code()));
    }

    @PutMapping("/{roomId}/code")
    @Operation(
            summary = "Draw a new code",
            description = "Only the host. The old code and links stop working at once.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "The room with its new code")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "404",
            description = "Not a member")
    public ApiResponse<RoomResponse> changeCode(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID roomId) {
        return ApiResponse.ok(rooms.changeCode(actor.id(), roomId));
    }

    @PutMapping("/{roomId}/host")
    @Operation(summary = "Hand the room over", description = "Only the host, to another member.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "The room")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "404",
            description = "One of the two is no member")
    public ApiResponse<RoomResponse> transfer(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID roomId,
            @Valid @RequestBody TransferHostRequest request) {
        return ApiResponse.ok(rooms.transfer(actor.id(), roomId, request.userId()));
    }

    @DeleteMapping("/connections")
    @PreAuthorize("isAuthenticated()")
    @Operation(
            summary = "Close the sockets of this session",
            description =
                    "Called right before signing out, which the auth service handles alone. Works"
                            + " while rooms are off, because sockets serve more than rooms.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "Closed")
    public ApiResponse<Void> disconnect(@Parameter(hidden = true) Authentication session) {
        rooms.signOut(((Principal) session.getPrincipal()).id(), (String) session.getCredentials());
        return ApiResponse.ok(null);
    }
}
