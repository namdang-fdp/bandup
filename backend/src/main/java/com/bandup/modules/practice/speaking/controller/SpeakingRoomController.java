package com.bandup.modules.practice.speaking.controller;

import com.bandup.common.config.ApiConfiguration;
import com.bandup.common.response.ApiResponse;
import com.bandup.modules.practice.speaking.dto.request.ExchangeTicketRequest;
import com.bandup.modules.practice.speaking.dto.request.RoomAnswerRequest;
import com.bandup.modules.practice.speaking.dto.request.RoomEndRequest;
import com.bandup.modules.practice.speaking.dto.request.RoomRecordingRequest;
import com.bandup.modules.practice.speaking.dto.response.RoomCheckResponse;
import com.bandup.modules.practice.speaking.dto.response.RoomPlanResponse;
import com.bandup.modules.practice.speaking.dto.response.RoomUploadResponse;
import com.bandup.modules.practice.speaking.service.SpeakingRoomService;

import jakarta.validation.Valid;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

import io.swagger.v3.oas.annotations.Hidden;

/**
 * What ai-service calls for a session. No learner and no proxy reaches it. Contract:
 * ai-service/tests/contract/speaking-room.json.
 */
@Hidden
@RestController
@RequestMapping(ApiConfiguration.INTERNAL + "/speaking")
@PreAuthorize("hasAuthority('service:ai')")
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class SpeakingRoomController {
    SpeakingRoomService room;

    @PostMapping("/tickets/exchange")
    public ApiResponse<RoomPlanResponse> exchange(
            @Valid @RequestBody ExchangeTicketRequest request) {
        return ApiResponse.ok(room.exchange(request.ticket(), request.side()));
    }

    @PostMapping("/sessions/{sessionId}/check")
    public ApiResponse<RoomCheckResponse> check(@PathVariable UUID sessionId) {
        return ApiResponse.ok(new RoomCheckResponse(room.allowed(sessionId)));
    }

    @PostMapping("/sessions/{sessionId}/recordings")
    public ApiResponse<RoomUploadResponse> recording(
            @PathVariable UUID sessionId, @Valid @RequestBody RoomRecordingRequest request) {
        return ApiResponse.ok(new RoomUploadResponse(room.recordingUrl(sessionId, request.turn())));
    }

    @PostMapping("/sessions/{sessionId}/answers")
    public ApiResponse<Void> answer(
            @PathVariable UUID sessionId, @Valid @RequestBody RoomAnswerRequest request) {
        room.answer(sessionId, request);
        return ApiResponse.ok(null);
    }

    @PostMapping("/sessions/{sessionId}/end")
    public ApiResponse<Void> end(
            @PathVariable UUID sessionId, @Valid @RequestBody RoomEndRequest request) {
        room.end(sessionId, request.reason(), request.seconds());
        return ApiResponse.ok(null);
    }
}
