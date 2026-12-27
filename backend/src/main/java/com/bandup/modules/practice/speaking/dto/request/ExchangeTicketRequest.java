package com.bandup.modules.practice.speaking.dto.request;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;

public record ExchangeTicketRequest(
        @NotNull @Pattern(regexp = "[A-Za-z0-9_-]{43}") String ticket) {}
