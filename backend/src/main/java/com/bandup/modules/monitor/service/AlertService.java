package com.bandup.modules.monitor.service;

import com.bandup.modules.monitor.dto.response.AlertResponse;

import org.springframework.data.domain.Page;

/** Looks for what an administrator should know, and says each thing once. */
public interface AlertService {
    void check();

    /** Notes something about one payment. */
    void payment(long orderCode);

    /** Sends what Discord does not have yet. */
    void tell();

    Page<AlertResponse> list(int page, int size);
}
