package com.bandup.common.response;

import com.bandup.common.exception.ErrorCode;

import com.fasterxml.jackson.annotation.JsonInclude;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record ApiResponse<T>(boolean success, T data, Object meta, ApiError error) {
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record ApiError(String code, String message, Object details) {}

    public static <T> ApiResponse<T> ok(T data) {
        return ok(data, null);
    }

    public static <T> ApiResponse<T> ok(T data, Object meta) {
        return new ApiResponse<>(true, data, meta, null);
    }

    public static ApiResponse<Void> failure(ErrorCode code, Object details) {
        return new ApiResponse<>(
                false, null, null, new ApiError(code.name(), code.message(), details));
    }
}
