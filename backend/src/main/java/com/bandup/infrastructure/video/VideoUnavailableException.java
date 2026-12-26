package com.bandup.infrastructure.video;

/** The provider did not do it. Carries only a short code, never an answer or a key. */
public class VideoUnavailableException extends RuntimeException {
    public VideoUnavailableException(String code) {
        super(code);
    }
}
