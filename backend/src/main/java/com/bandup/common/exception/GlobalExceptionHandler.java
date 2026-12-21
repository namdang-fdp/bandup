package com.bandup.common.exception;

import com.bandup.common.response.ApiResponse;
import org.springframework.http.ResponseEntity;
import org.springframework.web.ErrorResponse;
import org.springframework.web.bind.annotation.*;

@RestControllerAdvice
public class GlobalExceptionHandler {
    @ExceptionHandler
    ResponseEntity<ApiResponse<Void>> business(ApiException e){
        return ResponseEntity.status(e.code().status()).body(ApiResponse.failure(e.code(),e.details()));
    }

    @ExceptionHandler
    ResponseEntity<ApiResponse<Void>> unexpected(Exception e){
        if(e instanceof ErrorResponse web && web.getStatusCode().is4xxClientError()){
            var code=web.getStatusCode().value()==404?CommonError.NOT_FOUND:CommonError.INVALID_REQUEST;
            return ResponseEntity.status(web.getStatusCode()).headers(web.getHeaders()).body(ApiResponse.failure(code,null));
        }
        return ResponseEntity.internalServerError().body(ApiResponse.failure(CommonError.INTERNAL_ERROR,null));
    }
}
