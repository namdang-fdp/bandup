package com.bandup.modules.intake.dto.request;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import tools.jackson.databind.JsonNode;

import java.util.List;

/**
 * @param version of what the sender read, so that a newer edit is not lost
 * @param notes take the place of those before; null keeps them
 */
public record UpdateItemRequest(
        @NotBlank @Size(max = 100) String version,
        @NotNull JsonNode data,
        @Size(max = 50) List<SendPackageRequest.@NotNull @Valid Note> notes) {}
