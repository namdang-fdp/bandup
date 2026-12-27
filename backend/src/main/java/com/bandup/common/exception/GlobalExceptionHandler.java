package com.bandup.common.exception;

import com.bandup.common.request.RequestLogFilter;
import com.bandup.common.response.ApiResponse;

import jakarta.servlet.http.HttpServletRequest;

import org.springframework.beans.TypeMismatchException;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.AuthenticationException;
import org.springframework.web.ErrorResponse;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

@RestControllerAdvice
public class GlobalExceptionHandler {
    @ExceptionHandler
    ResponseEntity<ApiResponse<Void>> business(ApiException e) {
        return ResponseEntity.status(e.code().status())
                .body(ApiResponse.failure(e.code(), e.details()));
    }

    @ExceptionHandler({TypeMismatchException.class, HttpMessageNotReadableException.class})
    ResponseEntity<ApiResponse<Void>> invalidRequest() {
        return ResponseEntity.badRequest()
                .body(ApiResponse.failure(CommonError.INVALID_REQUEST, null));
    }

    @ExceptionHandler
    ResponseEntity<ApiResponse<Void>> unexpected(Exception e, HttpServletRequest request) {
        if (e instanceof AccessDeniedException denied) throw denied;
        if (e instanceof AuthenticationException auth) throw auth;
        if (e instanceof ErrorResponse web && web.getStatusCode().is4xxClientError()) {
            var code =
                    web.getStatusCode().value() == 404
                            ? CommonError.NOT_FOUND
                            : CommonError.INVALID_REQUEST;
            return ResponseEntity.status(web.getStatusCode())
                    .headers(web.getHeaders())
                    .body(ApiResponse.failure(code, null));
        }
        RequestLogFilter.failed(request, e);
        return ResponseEntity.internalServerError()
                .body(ApiResponse.failure(CommonError.INTERNAL_ERROR, null));
    }
}
