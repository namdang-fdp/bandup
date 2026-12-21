package com.bandupcontract;

import com.bandup.common.config.ApiConfiguration;
import com.bandup.common.exception.*;
import com.bandup.common.response.ApiResponse;

import io.swagger.v3.oas.annotations.*;
import io.swagger.v3.oas.annotations.enums.SecuritySchemeType;
import io.swagger.v3.oas.annotations.media.*;
import io.swagger.v3.oas.annotations.responses.*;
import io.swagger.v3.oas.annotations.security.*;
import io.swagger.v3.oas.annotations.tags.Tag;

import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping(
        path = ApiConfiguration.V1,
        version = ApiConfiguration.VERSION,
        produces = "application/json")
@Tag(name = "Contract")
@SecurityScheme(name = "fixture", type = SecuritySchemeType.HTTP, scheme = "basic")
class ContractController {
    private final ContractService service;

    ContractController(ContractService service) {
        this.service = service;
    }

    @GetMapping("/contract")
    @PreAuthorize("hasRole('READER')")
    @Operation(
            summary = "Read sample",
            description = "Maps a synthetic record for the contract test.",
            security = @SecurityRequirement(name = "fixture"))
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "Sample",
                useReturnTypeSchema = true),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "401",
                description = "Anonymous",
                content = @Content(schema = @Schema(implementation = ApiResponse.class))),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "403",
                description = "Missing role",
                content = @Content(schema = @Schema(implementation = ApiResponse.class)))
    })
    public ApiResponse<ContractView> read() {
        return ApiResponse.ok(service.sample());
    }

    @Hidden
    @GetMapping("/errors/{id}")
    public void errors(@PathVariable @jakarta.validation.constraints.Min(0) int id) {
        if (id == 1)
            throw new ApiException(FixtureError.CONFLICT, java.util.Map.of("field", "sample"));
        throw new IllegalStateException("private answer");
    }

    enum FixtureError implements ErrorCode {
        CONFLICT;

        public HttpStatus status() {
            return HttpStatus.CONFLICT;
        }

        public String message() {
            return "Conflict";
        }
    }
}
