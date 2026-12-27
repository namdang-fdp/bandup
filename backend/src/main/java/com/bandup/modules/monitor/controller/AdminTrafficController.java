package com.bandup.modules.monitor.controller;

import com.bandup.common.config.ApiConfiguration;
import com.bandup.common.response.ApiResponse;
import com.bandup.common.response.PageResponse;
import com.bandup.modules.monitor.dto.request.DaysRequest;
import com.bandup.modules.monitor.dto.request.ListFailuresRequest;
import com.bandup.modules.monitor.dto.response.BusyHourResponse;
import com.bandup.modules.monitor.dto.response.FailureResponse;
import com.bandup.modules.monitor.dto.response.FunnelResponse;
import com.bandup.modules.monitor.dto.response.OnlineResponse;
import com.bandup.modules.monitor.dto.response.PageUseResponse;
import com.bandup.modules.monitor.dto.response.RetentionResponse;
import com.bandup.modules.monitor.dto.response.RouteUseResponse;
import com.bandup.modules.monitor.dto.response.TrafficDayResponse;
import com.bandup.modules.monitor.service.TrafficService;

import jakarta.validation.Valid;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springdoc.core.annotations.ParameterObject;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;

@RestController
@RequestMapping(path = ApiConfiguration.V1 + "/admin/traffic", version = ApiConfiguration.VERSION)
@PreAuthorize("hasAuthority('user:manage')")
@Tag(name = "Admin traffic")
@io.swagger.v3.oas.annotations.responses.ApiResponse(
        responseCode = "401",
        description = "Invalid session")
@io.swagger.v3.oas.annotations.responses.ApiResponse(
        responseCode = "403",
        description = "Missing permission")
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class AdminTrafficController {
    TrafficService traffic;

    @GetMapping("/online")
    @Operation(summary = "Who is on the site now")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "People and their pages")
    public ApiResponse<OnlineResponse> online() {
        return ApiResponse.ok(traffic.online());
    }

    @GetMapping("/days")
    @Operation(
            summary = "People and calls by day",
            description = "At most a year. Days are those of Vietnam.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "One row per day")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "400",
            description = "Invalid or too long window")
    public ApiResponse<List<TrafficDayResponse>> days(
            @ParameterObject @ModelAttribute @Valid DaysRequest days) {
        return ApiResponse.ok(traffic.days(days.from(), days.to()));
    }

    @GetMapping("/hours")
    @Operation(
            summary = "When people come",
            description = "The last four weeks together. Hours without anybody are left out.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "People by weekday and hour")
    public ApiResponse<List<BusyHourResponse>> hours() {
        return ApiResponse.ok(traffic.hours());
    }

    @GetMapping("/pages")
    @Operation(summary = "The most opened pages", description = "At most 90 days.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "At most 30 pages")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "400",
            description = "Invalid or too long window")
    public ApiResponse<List<PageUseResponse>> pages(
            @ParameterObject @ModelAttribute @Valid DaysRequest days) {
        return ApiResponse.ok(traffic.pages(days.from(), days.to()));
    }

    @GetMapping("/routes")
    @Operation(
            summary = "Calls by route",
            description = "At most 90 days. Written down every minute.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "The most called first")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "400",
            description = "Invalid or too long window")
    public ApiResponse<List<RouteUseResponse>> routes(
            @ParameterObject @ModelAttribute @Valid DaysRequest days) {
        return ApiResponse.ok(traffic.routes(days.from(), days.to()));
    }

    @GetMapping("/retention")
    @Operation(
            summary = "Who comes back",
            description =
                    "The last eight weeks by the week of joining. back starts with that week itself.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "The oldest week first")
    public ApiResponse<List<RetentionResponse>> retention() {
        return ApiResponse.ok(traffic.retention());
    }

    @GetMapping("/funnel")
    @Operation(
            summary = "From joining to paying",
            description = "At most a year, by the day of joining.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "How far they came")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "400",
            description = "Invalid or too long window")
    public ApiResponse<FunnelResponse> funnel(
            @ParameterObject @ModelAttribute @Valid DaysRequest days) {
        return ApiResponse.ok(traffic.funnel(days.from(), days.to()));
    }

    @GetMapping("/failures")
    @Operation(
            summary = "Find unexpected failures",
            description =
                    "The latest first, kept for 14 days, without what was sent. req finds the one whose X-Request-Id somebody reports. meta holds page, size, total.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "One page of failures")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "400",
            description = "Invalid filter, page or size")
    public ApiResponse<List<FailureResponse>> failures(
            @ParameterObject @ModelAttribute @Valid ListFailuresRequest request) {
        var found = traffic.failures(request);
        return ApiResponse.ok(
                found.getContent(),
                new PageResponse(request.page(), request.size(), found.getTotalElements()));
    }
}
