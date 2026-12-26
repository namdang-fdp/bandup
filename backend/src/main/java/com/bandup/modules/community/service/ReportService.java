package com.bandup.modules.community.service;

import com.bandup.common.security.SessionAuthenticator.Principal;
import com.bandup.modules.community.dto.request.ListPageRequest;
import com.bandup.modules.community.dto.request.ReportRequest;
import com.bandup.modules.community.dto.response.ReportResponse;

import org.springframework.data.domain.Page;

import java.time.Instant;
import java.util.UUID;

public interface ReportService {
    /** Reporting the same again changes nothing. INVALID_REQUEST for the own article. */
    void reportPost(Principal actor, UUID postId, ReportRequest request);

    void reportComment(Principal actor, UUID commentId, ReportRequest request);

    /** Open ones, oldest first. */
    Page<ReportResponse> list(ListPageRequest request);

    /** Something was done about it. */
    void resolve(Principal actor, UUID reportId);

    /** There was nothing wrong. */
    void dismiss(Principal actor, UUID reportId);

    /** Closed reports forget who sent them after 90 days. */
    void forgetReporters(Instant now);
}
