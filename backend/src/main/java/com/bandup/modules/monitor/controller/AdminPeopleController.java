package com.bandup.modules.monitor.controller;

import com.bandup.common.config.ApiConfiguration;
import com.bandup.common.response.ApiResponse;
import com.bandup.common.response.PageResponse;
import com.bandup.modules.monitor.dto.request.ListPeopleRequest;
import com.bandup.modules.monitor.dto.response.AccountViewResponse;
import com.bandup.modules.monitor.dto.response.PersonRowResponse;
import com.bandup.modules.monitor.service.PeopleViewService;

import jakarta.validation.Valid;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springdoc.core.annotations.ParameterObject;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;

@RestController
@RequestMapping(path = ApiConfiguration.V1 + "/admin/people", version = ApiConfiguration.VERSION)
@PreAuthorize("hasAuthority('user:manage')")
@Tag(name = "Admin people")
@io.swagger.v3.oas.annotations.responses.ApiResponse(
        responseCode = "401",
        description = "Invalid session")
@io.swagger.v3.oas.annotations.responses.ApiResponse(
        responseCode = "403",
        description = "Missing permission")
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class AdminPeopleController {
    PeopleViewService people;

    @GetMapping
    @Operation(
            summary = "Search accounts",
            description =
                    "The newest first, with address, plan and last visit. meta holds page, size, total.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "One page of accounts")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "400",
            description = "Invalid filter, page or size")
    public ApiResponse<List<PersonRowResponse>> list(
            @ParameterObject @ModelAttribute @Valid ListPeopleRequest request) {
        var found = people.list(request);
        return ApiResponse.ok(
                found.getContent(),
                new PageResponse(request.page(), request.size(), found.getTotalElements()));
    }

    @GetMapping("/{userId}")
    @Operation(
            summary = "Read one account",
            description = "With its devices, active days and last pages. Never what they wrote.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "The account")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "404",
            description = "Unknown user")
    public ApiResponse<AccountViewResponse> get(@PathVariable UUID userId) {
        return ApiResponse.ok(people.get(userId));
    }
}
