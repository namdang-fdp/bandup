package com.bandup.infrastructure.payment;

/** No usable answer from payOS. Has no cause on purpose: that could quote a response. */
public class PayOsUnavailableException extends RuntimeException {
    PayOsUnavailableException(String reason) {
        super(reason);
    }
}
