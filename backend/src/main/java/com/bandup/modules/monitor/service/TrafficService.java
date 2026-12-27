package com.bandup.modules.monitor.service;

import com.bandup.modules.monitor.dto.request.ListFailuresRequest;
import com.bandup.modules.monitor.dto.response.BusyHourResponse;
import com.bandup.modules.monitor.dto.response.FailureResponse;
import com.bandup.modules.monitor.dto.response.FunnelResponse;
import com.bandup.modules.monitor.dto.response.OnlineResponse;
import com.bandup.modules.monitor.dto.response.PageUseResponse;
import com.bandup.modules.monitor.dto.response.RetentionResponse;
import com.bandup.modules.monitor.dto.response.RouteUseResponse;
import com.bandup.modules.monitor.dto.response.TrafficDayResponse;

import org.springframework.data.domain.Page;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

/** How many people come, when, and what they use. */
public interface TrafficService {
    OnlineResponse online();

    List<TrafficDayResponse> days(LocalDate from, LocalDate to);

    /** The last four weeks. */
    List<BusyHourResponse> hours();

    List<PageUseResponse> pages(LocalDate from, LocalDate to);

    /** The most used first. */
    List<RouteUseResponse> routes(LocalDate from, LocalDate to);

    /** The last eight weeks, the oldest first. */
    List<RetentionResponse> retention();

    FunnelResponse funnel(LocalDate from, LocalDate to);

    Page<FailureResponse> failures(ListFailuresRequest request);

    /** Closes finished days and forgets what is too old. */
    void keep(Instant now);
}
