package com.bandup.modules.identity.api.dto;

import java.time.Instant;

/** Somewhere an account is signed in, such as "Firefox · Linux". */
public record SignIn(String device, Instant signedInAt, Instant renewedAt) {}
