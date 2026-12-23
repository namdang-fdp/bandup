package com.bandup.common.security;

import com.bandup.common.exception.CommonError;
import com.bandup.common.response.ApiResponse;

import jakarta.servlet.http.HttpServletResponse;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.beans.factory.annotation.Value;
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
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class SecurityConfiguration {
    ObjectMapper mapper;

    @Bean
    SecurityFilterChain defaults(
            HttpSecurity http,
            SessionAuthenticator authenticator,
            @Value("${APP_URL:http://localhost:3000}") String origin)
            throws Exception {
        return errors(http)
                .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .csrf(csrf -> csrf.spa())
                .addFilterBefore(
                        new SessionFilter(authenticator, this, origin),
                        AnonymousAuthenticationFilter.class)
                .authorizeHttpRequests(auth ->
                        auth.requestMatchers(HttpMethod.GET, "/actuator/health")
                                .permitAll()
                                .requestMatchers(
                                        HttpMethod.GET, "/api/v1/auth/me", "/api/v1/profile")
                                .authenticated()
                                .requestMatchers(
                                        HttpMethod.PUT,
                                        "/api/v1/profile",
                                        "/api/v1/profile/ui-locale")
                                .authenticated()
                                .requestMatchers(HttpMethod.GET, "/api/v1/admin/users")
                                .authenticated()
                                .requestMatchers("/api/v1/admin/users/*/roles/*")
                                .authenticated()
                                .requestMatchers(
                                        HttpMethod.POST,
                                        "/api/v1/admin/tests",
                                        "/api/v1/admin/tests/uploads",
                                        "/api/v1/admin/tests/*/revisions")
                                .authenticated()
                                .requestMatchers(HttpMethod.GET, "/api/v1/tests", "/api/v1/tests/*")
                                .authenticated()
                                .requestMatchers(HttpMethod.GET, "/api/v1/admin/tests/*")
                                .authenticated()
                                .requestMatchers(HttpMethod.PUT, "/api/v1/admin/tests/*")
                                .authenticated()
                                .anyRequest()
                                .denyAll())
                .build();
    }

    public HttpSecurity errors(HttpSecurity http) throws Exception {
        return http.exceptionHandling(errors ->
                errors.authenticationEntryPoint(
                                (req, res, e) -> write(res, CommonError.UNAUTHORIZED))
                        .accessDeniedHandler((req, res, e) -> write(res, CommonError.FORBIDDEN)));
    }

    public void write(HttpServletResponse response, CommonError code) throws IOException {
        response.setStatus(code.status().value());
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        mapper.writeValue(response.getOutputStream(), ApiResponse.failure(code, null));
    }
}
