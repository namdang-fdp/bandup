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
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.AnonymousAuthenticationFilter;
import org.springframework.security.web.authentication.session.NullAuthenticatedSessionStrategy;
import org.springframework.security.web.csrf.CsrfFilter;
import org.springframework.security.web.servlet.util.matcher.PathPatternRequestMatcher;
import org.springframework.security.web.util.matcher.OrRequestMatcher;
import org.springframework.security.web.util.matcher.RequestMatcher;

import tools.jackson.databind.ObjectMapper;

import java.io.IOException;

@Configuration
@EnableMethodSecurity
@EnableConfigurationProperties(RateLimitProperties.class)
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class SecurityConfiguration {
    /**
     * Called by payOS without session, Origin or CSRF token; the signature in the body proves the
     * sender. Exactly this method and path, nothing below it.
     */
    static final RequestMatcher PAYMENT_WEBHOOK =
            PathPatternRequestMatcher.withDefaults()
                    .matcher(HttpMethod.POST, ApiConfiguration.V1 + "/billing/payos/webhook");

    /** The link and the header in every reminder; the token in the address proves enough. */
    static final RequestMatcher UNSUBSCRIBE =
            PathPatternRequestMatcher.withDefaults()
                    .matcher(HttpMethod.POST, ApiConfiguration.V1 + "/reminders/unsubscribe");

    /** Calls from outside the site that need no session. */
    static final RequestMatcher PUBLIC_WRITES = new OrRequestMatcher(PAYMENT_WEBHOOK, UNSUBSCRIBE);

    /** For AIs. Only a token opens it, never a session. */
    static final RequestMatcher MCP =
            PathPatternRequestMatcher.withDefaults().matcher(ApiConfiguration.V1 + "/mcp");

    /** All that a token opens. */
    static final RequestMatcher TOKEN_ROUTES =
            new OrRequestMatcher(
                    PathPatternRequestMatcher.withDefaults()
                            .matcher(ApiConfiguration.V1 + "/intake/**"),
                    MCP);

    /**
     * The words of public decks, which browsers and the proxy keep. No session is read and no
     * cookie is set, because a response with a cookie is not kept.
     */
    static final RequestMatcher WORD_SOUNDS =
            PathPatternRequestMatcher.withDefaults()
                    .matcher(HttpMethod.GET, ApiConfiguration.V1 + "/word-sounds/{soundId}.mp3");

    ObjectMapper mapper;

    /** What ai-service calls. It uses the key that also opens ai-service to us. */
    @Bean
    @Order(1)
    SecurityFilterChain internal(
            HttpSecurity http, @Value("${bandup.ai.service-key}") String serviceKey)
            throws Exception {
        return errors(http)
                .securityMatcher(ApiConfiguration.INTERNAL + "/**")
                .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                // No browser and no cookie, so nothing to forge.
                .csrf(AbstractHttpConfigurer::disable)
                .addFilterBefore(
                        new InternalKeyFilter(serviceKey, this),
                        AnonymousAuthenticationFilter.class)
                .authorizeHttpRequests(auth -> auth.anyRequest().authenticated())
                .build();
    }

    @Bean
    @Order(2)
    SecurityFilterChain wordSounds(HttpSecurity http) throws Exception {
        return errors(http)
                .securityMatcher(WORD_SOUNDS)
                .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                // Only reads, and nothing about who asks.
                .csrf(AbstractHttpConfigurer::disable)
                .authorizeHttpRequests(auth -> auth.anyRequest().permitAll())
                .build();
    }

    @Bean
    SecurityFilterChain defaults(
            HttpSecurity http,
            SessionAuthenticator authenticator,
            TokenAuthenticator tokens,
            RateLimiter limiter,
            RateLimitProperties limits,
            @Value("${APP_URL:http://localhost:3000}") String origin)
            throws Exception {
        var requestLimits =
                new RequestLimits(
                        limiter,
                        limits.anonymous().named("anonymous"),
                        limits.user().named("user"),
                        this);
        return errors(http)
                .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                // Every request signs in anew here, and by default each one would replace the
                // token.
                // A write sent while a read is still answering would then carry the old one.
                .csrf(csrf ->
                        csrf.spa()
                                .sessionAuthenticationStrategy(
                                        new NullAuthenticatedSessionStrategy())
                                .ignoringRequestMatchers(PUBLIC_WRITES)
                                .ignoringRequestMatchers(request ->
                                        TOKEN_ROUTES.matches(request)
                                                && TokenFilter.claims(request)))
                .addFilterBefore(new TokenFilter(tokens, requestLimits, this), CsrfFilter.class)
                .addFilterBefore(
                        new SessionFilter(authenticator, requestLimits, this, origin),
                        AnonymousAuthenticationFilter.class)
                .authorizeHttpRequests(auth ->
                        auth.requestMatchers(HttpMethod.GET, "/actuator/health")
                                .permitAll()
                                .requestMatchers(PUBLIC_WRITES)
                                .permitAll()
                                // Public pages ask whether plans are on sale.
                                .requestMatchers(
                                        HttpMethod.GET, ApiConfiguration.V1 + "/billing/plans")
                                .permitAll()
                                .requestMatchers(HttpMethod.GET, ApiConfiguration.V1 + "/sign-up")
                                .permitAll()
                                .requestMatchers(MCP)
                                .hasAuthority("intake:send")
                                // The blog is open to visitors and search engines.
                                .requestMatchers(
                                        HttpMethod.GET,
                                        ApiConfiguration.V1 + "/blog/posts",
                                        ApiConfiguration.V1 + "/blog/posts/{slug}",
                                        ApiConfiguration.V1 + "/blog/posts/{postId}/comments",
                                        ApiConfiguration.V1 + "/comments/{commentId}/replies",
                                        ApiConfiguration.V1 + "/blog/tags",
                                        ApiConfiguration.V1 + "/blog/sitemap",
                                        ApiConfiguration.V1 + "/blog/images/{imageId}")
                                .permitAll()
                                // Visitors are counted too. Origin and CSRF token are checked.
                                .requestMatchers(
                                        HttpMethod.POST,
                                        ApiConfiguration.V1 + "/blog/posts/{postId}/views")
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
