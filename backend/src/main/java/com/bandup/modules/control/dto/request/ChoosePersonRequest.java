package com.bandup.modules.control.dto.request;

import jakarta.validation.constraints.Future;
import jakarta.validation.constraints.Size;

import java.time.Instant;

/** Without an end the person stays until taken off the list. */
public record ChoosePersonRequest(@Future Instant endsAt, @Size(max = 200) String note) {}
