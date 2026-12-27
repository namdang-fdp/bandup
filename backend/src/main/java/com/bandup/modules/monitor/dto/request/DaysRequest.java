package com.bandup.modules.monitor.dto.request;

import jakarta.validation.constraints.NotNull;

import java.time.LocalDate;

/** Both days are Vietnamese and included. */
public record DaysRequest(@NotNull LocalDate from, @NotNull LocalDate to) {}
