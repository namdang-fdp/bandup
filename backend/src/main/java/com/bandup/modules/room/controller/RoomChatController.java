package com.bandup.modules.room.controller;

import com.bandup.common.config.ApiConfiguration;
import com.bandup.common.response.ApiResponse;
import com.bandup.common.security.SessionAuthenticator.Principal;
import com.bandup.modules.room.dto.request.EditMessageRequest;
import com.bandup.modules.room.dto.request.ReactRequest;
import com.bandup.modules.room.dto.request.ReadMessagesRequest;
import com.bandup.modules.room.dto.request.SendMessageRequest;
import com.bandup.modules.room.dto.response.MessageResponse;
import com.bandup.modules.room.dto.response.SharedTaskResponse;
import com.bandup.modules.room.service.MessageService;
import com.bandup.modules.room.service.TaskService;

import jakarta.validation.Valid;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;

@RestController
@RequestMapping(path = ApiConfiguration.V1 + "/rooms/{roomId}", version = ApiConfiguration.VERSION)
@PreAuthorize("isAuthenticated() and @roomSwitchPolicy.open(principal.id())")
@Tag(name = "Room chat", description = "Messages and tasks the members of a study room share")
@io.swagger.v3.oas.annotations.responses.ApiResponse(
        responseCode = "401",
        description = "Invalid session")
@io.swagger.v3.oas.annotations.responses.ApiResponse(
        responseCode = "403",
        description =
                "Rooms are switched off, NOT_HOST, or a write with a wrong Origin or CSRF token")
@io.swagger.v3.oas.annotations.responses.ApiResponse(
        responseCode = "404",
        description = "The reader is not in this room, or no such message")
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class RoomChatController {
    MessageService messages;
    TaskService tasks;

    @GetMapping("/messages")
    @Operation(
            summary = "Read the chat",
            description =
                    "Up to 50 at a time, from the first stay of the reader on. Messages of learners with a block between them are left out.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "Newest first")
    public ApiResponse<List<MessageResponse>> messages(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID roomId,
            @RequestParam(required = false) UUID before) {
        return ApiResponse.ok(messages.page(actor.id(), roomId, before));
    }

    @PostMapping("/messages")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(
            summary = "Send a message",
            description =
                    "Plain text. The same clientId again returns the first message, so a lost answer is safe to repeat.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "201",
            description = "The message")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "400",
            description = "No text, or more than 1000 characters")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "429",
            description = "More than 20 a minute or 1000 a day")
    public ApiResponse<MessageResponse> send(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID roomId,
            @Valid @RequestBody SendMessageRequest request) {
        return ApiResponse.ok(messages.send(actor.id(), roomId, request));
    }

    @PutMapping("/messages/{messageId}")
    @Operation(summary = "Edit a message", description = "Only the author, for 15 minutes.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "The message")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "409",
            description = "MESSAGE_TOO_OLD")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "429",
            description = "Too many changes")
    public ApiResponse<MessageResponse> edit(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID roomId,
            @PathVariable UUID messageId,
            @Valid @RequestBody EditMessageRequest request) {
        return ApiResponse.ok(messages.edit(actor.id(), roomId, messageId, request.content()));
    }

    @DeleteMapping("/messages/{messageId}")
    @Operation(
            summary = "Delete a message",
            description = "By the author or the host. The words are erased, a mark stays.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "Deleted, also when it was before")
    public ApiResponse<Void> delete(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID roomId,
            @PathVariable UUID messageId) {
        messages.delete(actor.id(), roomId, messageId);
        return ApiResponse.ok(null);
    }

    @PutMapping("/messages/{messageId}/reaction")
    @Operation(
            summary = "React to a message",
            description = "One reaction per person. Without a kind it goes away.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "The message")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "429",
            description = "Too many changes")
    public ApiResponse<MessageResponse> react(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID roomId,
            @PathVariable UUID messageId,
            @Valid @RequestBody ReactRequest request) {
        return ApiResponse.ok(messages.react(actor.id(), roomId, messageId, request.kind()));
    }

    @PutMapping("/read")
    @Operation(
            summary = "Note what has been read",
            description = "Never goes back to an older message.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "Noted")
    public ApiResponse<Void> read(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID roomId,
            @Valid @RequestBody ReadMessagesRequest request) {
        messages.read(actor.id(), roomId, request.messageId());
        return ApiResponse.ok(null);
    }

    @GetMapping("/tasks")
    @Operation(
            summary = "List what the members show of their day",
            description = "Everybody by their own today. Private tasks never appear.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "Oldest first")
    public ApiResponse<List<SharedTaskResponse>> tasks(
            @Parameter(hidden = true) @AuthenticationPrincipal Principal actor,
            @PathVariable UUID roomId) {
        return ApiResponse.ok(tasks.shared(actor.id(), roomId));
    }
}
