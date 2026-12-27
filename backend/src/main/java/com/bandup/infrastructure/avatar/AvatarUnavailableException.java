package com.bandup.infrastructure.avatar;

/** Trying again may help. The message is a short code. */
public class AvatarUnavailableException extends RuntimeException {
    AvatarUnavailableException(String code) {
        super(code);
    }
}
