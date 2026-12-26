package com.bandup.infrastructure.avatar;

/** The file can never become an examiner. The message is a short code for its owner. */
public class AvatarRefusedException extends RuntimeException {
    AvatarRefusedException(String code) {
        super(code);
    }
}
