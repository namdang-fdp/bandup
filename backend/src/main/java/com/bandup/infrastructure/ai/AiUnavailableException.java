package com.bandup.infrastructure.ai;

/** No answer yet; the same request may work later. Carries only a short code, never content. */
public class AiUnavailableException extends RuntimeException {
    public AiUnavailableException(String code) {
        super(code);
    }
}
