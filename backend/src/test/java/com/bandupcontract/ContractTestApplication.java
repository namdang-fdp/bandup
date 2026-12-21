package com.bandupcontract;

import com.bandup.BandUpApplication;
import com.bandup.common.exception.CommonError;
import com.bandup.common.security.SecurityConfiguration;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.SpringApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.ComponentScan;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Import;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.provisioning.InMemoryUserDetailsManager;
import org.springframework.security.web.SecurityFilterChain;

@Configuration
@Import(BandUpApplication.class)
@ComponentScan
public class ContractTestApplication {
    public static void main(String[] args) {
        SpringApplication.run(
                ContractTestApplication.class,
                "--server.address=127.0.0.1",
                "--server.port=18081",
                "--springdoc.api-docs.enabled=true");
    }

    @Bean
    InMemoryUserDetailsManager accounts(@Value("${CONTRACT_PASSWORD}") String password) {
        return new InMemoryUserDetailsManager(
                User.withUsername("reader").password("{noop}" + password).roles("READER").build(),
                User.withUsername("guest").password("{noop}" + password).roles("GUEST").build());
    }

    @Bean
    @Order(1)
    SecurityFilterChain contract(HttpSecurity http, SecurityConfiguration security)
            throws Exception {
        return security.errors(http.securityMatcher("/api/**", "/v3/api-docs"))
                .httpBasic(
                        basic ->
                                basic.authenticationEntryPoint(
                                        (req, res, e) ->
                                                security.write(res, CommonError.UNAUTHORIZED)))
                .authorizeHttpRequests(
                        auth ->
                                auth.requestMatchers(HttpMethod.GET, "/v3/api-docs")
                                        .permitAll()
                                        .requestMatchers(
                                                HttpMethod.GET,
                                                "/api/v1/contract",
                                                "/api/v1/errors/*",
                                                "/api/v2/contract",
                                                "/api/contract")
                                        .authenticated()
                                        .anyRequest()
                                        .denyAll())
                .build();
    }
}
