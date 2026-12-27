package com.bandup.modules.room.api.dto;

import java.time.LocalDate;

/**
 * What calls sent this month, in bytes.
 *
 * @param month its first day, in UTC like the provider's bill
 */
public record CallUse(LocalDate month, long bytes, long videoCap, long audioCap) {}
