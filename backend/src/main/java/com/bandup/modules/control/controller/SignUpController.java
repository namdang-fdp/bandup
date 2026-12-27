package com.bandup.modules.control.controller;

import com.bandup.common.config.ApiConfiguration;
import com.bandup.common.response.ApiResponse;
import com.bandup.modules.control.dto.response.SignUpResponse;
import com.bandup.modules.control.service.FeatureService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;

@RestController
@RequestMapping(path = ApiConfiguration.V1 + "/sign-up", version = ApiConfiguration.VERSION)
@Tag(name = "Sign-up", description = "Public")
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class SignUpController {
    FeatureService features;

    @GetMapping
    @PreAuthorize("permitAll()")
    @Operation(
            summary = "Ask whether new accounts are possible",
            description =
                    "The auth service asks before it makes one, and the page before it shows the form.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "Open or not")
    public ApiResponse<SignUpResponse> signUp() {
        return ApiResponse.ok(new SignUpResponse(features.signUpOpen()));
    }
}
