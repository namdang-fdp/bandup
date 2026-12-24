package com.bandup.modules.billing.controller;

import com.bandup.common.config.ApiConfiguration;
import com.bandup.common.response.ApiResponse;
import com.bandup.modules.billing.service.WebhookService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;

@RestController
@RequestMapping(path = ApiConfiguration.V1 + "/billing", version = ApiConfiguration.VERSION)
@Tag(name = "Billing")
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class PayOsWebhookController {
    WebhookService webhooks;

    @PostMapping("/payos/webhook")
    @PreAuthorize("permitAll()")
    @Operation(
            summary = "Receive a payOS payment notice",
            description =
                    "Only payOS calls this. No session: the signature in the body proves the sender.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "Received, also when it is a repeat or matches no order"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "400",
                description = "INVALID_SIGNATURE"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "429",
                description = "Too many requests from one address")
    })
    public ApiResponse<Void> receive(@RequestBody String body) {
        webhooks.receive(body);
        return ApiResponse.ok(null);
    }
}
