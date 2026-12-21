package com.bandup.common.security;

import com.bandup.common.exception.CommonError;
import com.bandup.common.response.ApiResponse;

import jakarta.servlet.http.HttpServletResponse;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.web.SecurityFilterChain;

import tools.jackson.databind.ObjectMapper;

import java.io.IOException;

@Configuration
@EnableMethodSecurity
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class SecurityConfiguration {
    ObjectMapper mapper;

    @Bean
    SecurityFilterChain defaults(HttpSecurity http) throws Exception {
        return errors(http)
                .authorizeHttpRequests(
                        auth ->
                                auth.requestMatchers(HttpMethod.GET, "/actuator/health")
                                        .permitAll()
                                        .anyRequest()
                                        .denyAll())
                .build();
    }

    public HttpSecurity errors(HttpSecurity http) throws Exception {
        return http.exceptionHandling(
                errors ->
                        errors.authenticationEntryPoint(
                                        (req, res, e) -> write(res, CommonError.UNAUTHORIZED))
                                .accessDeniedHandler(
                                        (req, res, e) -> write(res, CommonError.FORBIDDEN)));
    }

    public void write(HttpServletResponse response, CommonError code) throws IOException {
        response.setStatus(code.status().value());
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        mapper.writeValue(response.getOutputStream(), ApiResponse.failure(code, null));
    }
}
