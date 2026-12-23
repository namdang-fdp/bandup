package com.bandup.common.security;

import com.bandup.common.config.ApiConfiguration;
import com.bandup.common.exception.CommonError;
import com.bandup.common.exception.ErrorCode;
import com.bandup.common.response.ApiResponse;
import com.bandup.infrastructure.ratelimit.RateLimitProperties;
import com.bandup.infrastructure.ratelimit.RateLimiter;

import jakarta.servlet.http.HttpServletResponse;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.AnonymousAuthenticationFilter;

import tools.jackson.databind.ObjectMapper;

import java.io.IOException;

@Configuration
@EnableMethodSecurity
@EnableConfigurationProperties(RateLimitProperties.class)
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class SecurityConfiguration {
    ObjectMapper mapper;

    @Bean
    SecurityFilterChain defaults(
            HttpSecurity http,
            SessionAuthenticator authenticator,
            RateLimiter limiter,
            RateLimitProperties limits,
            @Value("${APP_URL:http://localhost:3000}") String origin)
            throws Exception {
        return errors(http)
                .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .csrf(csrf -> csrf.spa())
                .addFilterBefore(
                        new SessionFilter(
                                authenticator,
                                limiter,
                                limits.anonymous().named("anonymous"),
                                limits.user().named("user"),
                                this,
                                origin),
                        AnonymousAuthenticationFilter.class)
                .authorizeHttpRequests(auth ->
                        auth.requestMatchers(HttpMethod.GET, "/actuator/health")
                                .permitAll()
                                // @PreAuthorize on each route decides the rest.
                                .requestMatchers(ApiConfiguration.V1 + "/**")
                                .authenticated()
                                .anyRequest()
                                .denyAll())
                .build();
    }

    public HttpSecurity errors(HttpSecurity http) throws Exception {
        return http.exceptionHandling(errors ->
                errors.authenticationEntryPoint(
                                (req, res, e) -> write(res, CommonError.UNAUTHORIZED, null))
                        .accessDeniedHandler(
                                (req, res, e) -> write(res, CommonError.FORBIDDEN, null)));
    }

    public void write(HttpServletResponse response, ErrorCode code, Object details)
            throws IOException {
        response.setStatus(code.status().value());
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        mapper.writeValue(response.getOutputStream(), ApiResponse.failure(code, details));
    }
}
