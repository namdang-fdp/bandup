package com.bandup.modules.room.controller;

import com.bandup.common.config.ApiConfiguration;
import com.bandup.common.response.ApiResponse;
import com.bandup.common.security.SessionAuthenticator.Principal;
import com.bandup.modules.room.dto.response.RoomGuestResponse;
import com.bandup.modules.room.dto.response.RoomPersonResponse;
import com.bandup.modules.room.service.RoomService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;

@RestController
@RequestMapping(path = ApiConfiguration.V1 + "/rooms/{roomId}", version = ApiConfiguration.VERSION)
@PreAuthorize("isAuthenticated() and @roomSwitchPolicy.open()")
@Tag(name = "Room people", description = "Who is in a study room, invited or kept out")
@io.swagger.v3.oas.annotations.responses.ApiResponse(
        responseCode = "401",
        description = "Invalid session")
@io.swagger.v3.oas.annotations.responses.ApiResponse(
        responseCode = "403",
        description =
                "Rooms are switched off, NOT_HOST, or a write with a wrong Origin or CSRF token")
@io.swagger.v3.oas.annotations.responses.ApiResponse(
        responseCode = "404",
        description = "The reader is not in this room")
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class RoomPeopleController {
    RoomService rooms;

    @GetMapping("/people")
    @Operation(
            summary = "List the members",
            description =
                    "Whoever is present comes first. Learners with a block between them do not see each other here.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "Members")
    public ApiResponse<List<RoomPersonResponse>> people(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID roomId) {
        return ApiResponse.ok(rooms.people(actor.id(), roomId));
    }

    @DeleteMapping("/people/{userId}")
    @Operation(
            summary = "Leave, or show somebody the door",
            description =
                    "With the own id the learner leaves; a leaving host is followed by the oldest member present, and the last one out closes the room. With another id only the host may do it, and ban=true keeps them out.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "Not in the room, also when they had left before")
    public ApiResponse<Void> remove(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID roomId,
            @PathVariable UUID userId,
            @RequestParam(defaultValue = "false") boolean ban) {
        rooms.remove(actor.id(), roomId, userId, ban);
        return ApiResponse.ok(null);
    }

    @GetMapping("/bans")
    @Operation(summary = "List who is kept out", description = "Only for the host.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "Newest first")
    public ApiResponse<List<RoomGuestResponse>> bans(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID roomId) {
        return ApiResponse.ok(rooms.bans(actor.id(), roomId));
    }

    @DeleteMapping("/bans/{userId}")
    @Operation(
            summary = "Let somebody in again",
            description = "Only the host. They still have to enter by themselves.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "Not kept out, also when there was no ban")
    public ApiResponse<Void> liftBan(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID roomId,
            @PathVariable UUID userId) {
        rooms.liftBan(actor.id(), roomId, userId);
        return ApiResponse.ok(null);
    }

    @GetMapping("/invites")
    @Operation(summary = "List open invitations", description = "For every member.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "Newest first")
    public ApiResponse<List<RoomGuestResponse>> invited(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID roomId) {
        return ApiResponse.ok(rooms.invited(actor.id(), roomId));
    }

    @PutMapping("/invites/{userId}")
    @Operation(
            summary = "Invite a friend",
            description =
                    "Every member may, but only their own friends. It opens the room whatever its privacy, for a week.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "Invited, or already in the room")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "409",
            description = "Not a friend")
    public ApiResponse<Void> invite(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID roomId,
            @PathVariable UUID userId) {
        rooms.invite(actor.id(), roomId, userId);
        return ApiResponse.ok(null);
    }

    @DeleteMapping("/invites/{userId}")
    @Operation(
            summary = "Decline an invitation or take it back",
            description = "Declining needs no membership. Taking back is for the host.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "No invitation left")
    public ApiResponse<Void> withdrawInvite(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID roomId,
            @PathVariable UUID userId) {
        rooms.withdrawInvite(actor.id(), roomId, userId);
        return ApiResponse.ok(null);
    }
}
