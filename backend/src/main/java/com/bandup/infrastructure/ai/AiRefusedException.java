package com.bandup.infrastructure.ai;

/** Asking again gives the same outcome. Carries only a short code, never content. */
public class AiRefusedException extends RuntimeException {
    public AiRefusedException(String code) {
        super(code);
    }
}
