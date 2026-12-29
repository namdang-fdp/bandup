package com.bandup.infrastructure.auth;

import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.client.ClientHttpRequestFactory;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.web.client.RestClient;

import java.net.http.HttpClient;
import java.time.Duration;

@Configuration(proxyBeanMethods = false)
@EnableConfigurationProperties(BetterAuthProperties.class)
class BetterAuthConfiguration {
    @Bean
    RestClient betterAuthClient(BetterAuthProperties properties) {
        return RestClient.builder()
                .baseUrl(properties.upstreamUrl())
                .requestFactory(requests(Duration.ofSeconds(3)))
                .build();
    }

    static ClientHttpRequestFactory requests(Duration timeout) {
        var http =
                HttpClient.newBuilder()
                        .followRedirects(HttpClient.Redirect.NEVER)
                        .connectTimeout(Duration.ofSeconds(2))
                        .build();
        var factory = new JdkClientHttpRequestFactory(http);
        factory.setReadTimeout(timeout);
        return factory;
    }
}
