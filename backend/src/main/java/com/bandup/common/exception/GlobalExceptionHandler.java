package com.bandup.common.exception;

import com.bandup.common.response.ApiResponse;

import org.springframework.http.ResponseEntity;
import org.springframework.web.ErrorResponse;
import org.springframework.web.bind.annotation.*;

@RestControllerAdvice
public class GlobalExceptionHandler {
    @ExceptionHandler
    ResponseEntity<ApiResponse<Void>> business(ApiException e) {
        return ResponseEntity.status(e.code().status())
                .body(ApiResponse.failure(e.code(), e.details()));
    }

    @ExceptionHandler
    ResponseEntity<ApiResponse<Void>> invalid(org.springframework.beans.TypeMismatchException e) {
        return ResponseEntity.badRequest()
                .body(ApiResponse.failure(CommonError.INVALID_REQUEST, null));
    }

    @ExceptionHandler({org.springframework.http.converter.HttpMessageNotReadableException.class})
    ResponseEntity<ApiResponse<Void>> unreadable() {
        return ResponseEntity.badRequest()
                .body(ApiResponse.failure(CommonError.INVALID_REQUEST, null));
    }

    @ExceptionHandler
    ResponseEntity<ApiResponse<Void>> unexpected(Exception e) {
        if (e instanceof org.springframework.security.access.AccessDeniedException denied)
            throw denied;
        if (e instanceof org.springframework.security.core.AuthenticationException auth) throw auth;
        if (e instanceof ErrorResponse web && web.getStatusCode().is4xxClientError()) {
            var code =
                    web.getStatusCode().value() == 404
                            ? CommonError.NOT_FOUND
                            : CommonError.INVALID_REQUEST;
            return ResponseEntity.status(web.getStatusCode())
                    .headers(web.getHeaders())
                    .body(ApiResponse.failure(code, null));
        }
        return ResponseEntity.internalServerError()
                .body(ApiResponse.failure(CommonError.INTERNAL_ERROR, null));
    }
}
