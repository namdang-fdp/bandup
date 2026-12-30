package com.bandup.modules.room.controller;

import com.bandup.common.config.ApiConfiguration;
import com.bandup.common.response.ApiResponse;
import com.bandup.common.response.PageResponse;
import com.bandup.common.security.SessionAuthenticator.Principal;
import com.bandup.modules.room.dto.request.HandleReportRequest;
import com.bandup.modules.room.dto.request.ListAdminRoomsRequest;
import com.bandup.modules.room.dto.response.AdminAlleyResponse;
import com.bandup.modules.room.dto.response.AdminReportResponse;
import com.bandup.modules.room.dto.response.AdminRoomResponse;
import com.bandup.modules.room.dto.response.CallLockResponse;
import com.bandup.modules.room.dto.response.RoomTotalsResponse;
import com.bandup.modules.room.service.ModerationService;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springdoc.core.annotations.ParameterObject;
import org.springframework.data.domain.Page;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;

@RestController
@RequestMapping(path = ApiConfiguration.V1 + "/admin/rooms", version = ApiConfiguration.VERSION)
@PreAuthorize("hasAuthority('room:moderate')")
@Tag(
        name = "Admin rooms",
        description =
                "Needs room:moderate: the ADMIN role with MFA and a sign-in under 12 hours old. Shows no chat except reported messages.")
@io.swagger.v3.oas.annotations.responses.ApiResponse(
        responseCode = "401",
        description = "Invalid session")
@io.swagger.v3.oas.annotations.responses.ApiResponse(
        responseCode = "403",
        description = "Missing permission, or a write with a wrong Origin or CSRF token")
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class AdminRoomController {
    ModerationService moderation;

    @GetMapping("/totals")
    @Operation(
            summary = "Read the totals",
            description = "Rooms, people, focus, and what calls sent this month against the caps.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "The totals now")
    public ApiResponse<RoomTotalsResponse> totals() {
        return ApiResponse.ok(moderation.totals());
    }

    @GetMapping
    @Operation(
            summary = "List rooms to moderate",
            description = "The latest active first. meta holds page, size, total.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "One page of rooms")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "400",
            description = "Invalid filter, page or size")
    public ApiResponse<List<AdminRoomResponse>> rooms(
            @Valid @ModelAttribute @ParameterObject ListAdminRoomsRequest request) {
        return page(moderation.rooms(request));
    }

    @DeleteMapping("/{roomId}")
    @Operation(
            summary = "Close the room of somebody",
            description = "Everybody leaves, and it does not open again.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "Closed")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "404",
            description = "No open room with this id")
    public ApiResponse<Void> close(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID roomId) {
        moderation.close(actor.id(), roomId);
        return ApiResponse.ok(null);
    }

    @GetMapping("/alleys")
    @Operation(
            summary = "List the open alleys",
            description = "Who is in them now, never where they stand or what they say.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "The open alleys")
    public ApiResponse<List<AdminAlleyResponse>> alleys() {
        return ApiResponse.ok(moderation.alleys());
    }

    @DeleteMapping("/alleys/{alleyId}/people/{userId}")
    @Operation(
            summary = "Show somebody out of an alley",
            description = "They cannot come back to this one, but may enter another.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "200", description = "Out")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "404",
            description = "They are not in this alley")
    public ApiResponse<Void> showOut(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID alleyId,
            @PathVariable UUID userId) {
        moderation.showOut(actor.id(), alleyId, userId);
        return ApiResponse.ok(null);
    }

    @GetMapping("/reports")
    @Operation(
            summary = "List reports",
            description =
                    "The open ones, the oldest first, or the handled ones, the latest first. meta holds page, size, total.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "One page of reports")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "400",
            description = "Invalid page or size")
    public ApiResponse<List<AdminReportResponse>> reports(
            @RequestParam(defaultValue = "false") boolean handled,
            @RequestParam(defaultValue = "0") @Min(0) @Max(100_000) int page,
            @RequestParam(defaultValue = "20") @Min(1) @Max(100) int size) {
        return page(moderation.reports(handled, page, size));
    }

    @PutMapping("/reports/{reportId}")
    @Operation(
            summary = "Handle a report",
            description = "Repeating it changes nothing. OPEN puts it back into the queue.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "Stored")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "404",
            description = "Unknown report")
    public ApiResponse<Void> handle(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID reportId,
            @Valid @RequestBody HandleReportRequest request) {
        moderation.handle(actor.id(), reportId, request.status());
        return ApiResponse.ok(null);
    }

    @DeleteMapping("/reports/{reportId}/message")
    @Operation(
            summary = "Delete the reported message",
            description = "The room no longer shows it. The report keeps its copy.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "Deleted, also when it already was")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "404",
            description = "Unknown report, or it is not about a message")
    public ApiResponse<Void> deleteMessage(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID reportId) {
        moderation.deleteMessage(actor.id(), reportId);
        return ApiResponse.ok(null);
    }

    @GetMapping("/call-locks")
    @Operation(summary = "List who may not call", description = "The latest first.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "Everybody kept out of calls")
    public ApiResponse<List<CallLockResponse>> locks() {
        return ApiResponse.ok(moderation.locks());
    }

    @PutMapping("/call-locks/{userId}")
    @Operation(
            summary = "Keep somebody out of calls",
            description = "In every room, until it is taken back. The call they are in ends.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "Locked")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "404",
            description = "Unknown user")
    public ApiResponse<Void> lock(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID userId) {
        moderation.lock(actor.id(), userId);
        return ApiResponse.ok(null);
    }

    @DeleteMapping("/call-locks/{userId}")
    @Operation(summary = "Let somebody call again", description = "Repeating it changes nothing.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "Unlocked")
    public ApiResponse<Void> unlock(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID userId) {
        moderation.unlock(actor.id(), userId);
        return ApiResponse.ok(null);
    }

    private static <T> ApiResponse<List<T>> page(Page<T> found) {
        return ApiResponse.ok(
                found.getContent(),
                new PageResponse(found.getNumber(), found.getSize(), found.getTotalElements()));
    }
}
