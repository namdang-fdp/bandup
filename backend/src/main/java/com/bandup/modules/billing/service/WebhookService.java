package com.bandup.modules.billing.service;

public interface WebhookService {
    /** body is the request exactly as it arrived, because the signature covers it. */
    void receive(String body);
}
