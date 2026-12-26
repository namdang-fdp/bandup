package com.bandup.infrastructure.realtime;

import com.bandup.common.config.ApiConfiguration;
import com.bandup.common.security.SessionAuthenticator;

import jakarta.websocket.Session;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.experimental.NonFinal;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpStatus;
import org.springframework.http.server.ServerHttpRequest;
import org.springframework.http.server.ServerHttpResponse;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketHandler;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.adapter.NativeWebSocketSession;
import org.springframework.web.socket.config.annotation.EnableWebSocket;
import org.springframework.web.socket.config.annotation.WebSocketConfigurer;
import org.springframework.web.socket.config.annotation.WebSocketHandlerRegistry;
import org.springframework.web.socket.handler.TextWebSocketHandler;
import org.springframework.web.socket.server.HandshakeInterceptor;

import java.util.Map;
import java.util.UUID;

/**
 * GET /api/v1/socket. SessionFilter has already turned the cookie into a user or refused the
 * request, so the handshake only adds the Origin check that browsers do not make for sockets.
 */
@Configuration
@EnableWebSocket
@EnableConfigurationProperties(RealtimeProperties.class)
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class RealtimeConfiguration implements WebSocketConfigurer {
    private static final int FRAME_BYTES = 1024;
    private static final long SEND_TIMEOUT_MILLIS = 5_000;

    RealtimeHub hub;
    RealtimeProperties properties;

    @NonFinal
    @Value("${APP_URL:http://localhost:3000}")
    String origin;

    @Override
    public void registerWebSocketHandlers(WebSocketHandlerRegistry registry) {
        registry.addHandler(new Handler(hub), ApiConfiguration.V1 + "/socket")
                .setAllowedOrigins(origin)
                .addInterceptors(new Handshake(properties.enabled(), origin));
    }

    private record Handshake(boolean enabled, String origin) implements HandshakeInterceptor {
        @Override
        public boolean beforeHandshake(
                ServerHttpRequest request,
                ServerHttpResponse response,
                WebSocketHandler handler,
                Map<String, Object> attributes) {
            // Spring lets a request without Origin pass. Browsers always send one.
            if (enabled
                    && origin.equals(request.getHeaders().getOrigin())
                    && SecurityContextHolder.getContext().getAuthentication()
                            instanceof UsernamePasswordAuthenticationToken session
                    && session.getPrincipal() instanceof SessionAuthenticator.Principal user) {
                attributes.put("user", user.id());
                attributes.put("cookie", session.getCredentials());
                return true;
            }
            response.setStatusCode(HttpStatus.FORBIDDEN);
            return false;
        }

        @Override
        public void afterHandshake(
                ServerHttpRequest request,
                ServerHttpResponse response,
                WebSocketHandler handler,
                Exception e) {}
    }

    @RequiredArgsConstructor
    @FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
    private static class Handler extends TextWebSocketHandler {
        RealtimeHub hub;

        @Override
        public void afterConnectionEstablished(WebSocketSession session) {
            session.setTextMessageSizeLimit(FRAME_BYTES);
            session.setBinaryMessageSizeLimit(1);
            if (session instanceof NativeWebSocketSession tomcat
                    && tomcat.getNativeSession(Session.class) instanceof Session socket)
                socket.getUserProperties()
                        .put(
                                "org.apache.tomcat.websocket.BLOCKING_SEND_TIMEOUT",
                                SEND_TIMEOUT_MILLIS);
            var attributes = session.getAttributes();
            hub.open(session, (UUID) attributes.get("user"), (String) attributes.remove("cookie"));
        }

        @Override
        protected void handleTextMessage(WebSocketSession session, TextMessage message) {
            hub.received(session, message.getPayload());
        }

        @Override
        public void afterConnectionClosed(WebSocketSession session, CloseStatus status) {
            hub.closed(session);
        }
    }
}
