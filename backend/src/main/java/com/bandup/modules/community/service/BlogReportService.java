package com.bandup.modules.community.service;

import com.bandup.common.security.SessionAuthenticator.Principal;
import com.bandup.modules.community.dto.request.BlogReportRequest;
import com.bandup.modules.community.dto.request.ListPageRequest;
import com.bandup.modules.community.dto.response.ReportResponse;

import org.springframework.data.domain.Page;

import java.time.Instant;
import java.util.UUID;

public interface BlogReportService {
    /** Reporting the same again changes nothing. INVALID_REQUEST for the own article. */
    void reportPost(Principal actor, UUID postId, BlogReportRequest request);

    void reportComment(Principal actor, UUID commentId, BlogReportRequest request);

    /** Open ones, oldest first. */
    Page<ReportResponse> list(Principal actor, ListPageRequest request);

    /** Something was done about it. */
    void resolve(Principal actor, UUID reportId);

    /** There was nothing wrong. */
    void dismiss(Principal actor, UUID reportId);

    /** Closed reports forget who sent them after 90 days. */
    void forgetReporters(Instant now);
}
