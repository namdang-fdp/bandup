package com.bandup.infrastructure.alert;

import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.net.http.HttpClient;
import java.time.Duration;
import java.util.List;
import java.util.Map;

/** Writes into the owner's Discord channel. Nothing about a learner belongs there. */
@Component
@EnableConfigurationProperties(DiscordProperties.class)
public class DiscordAdapter {
    private final DiscordProperties properties;
    private final RestClient client;

    DiscordAdapter(DiscordProperties properties) {
        this.properties = properties;
        var factory =
                new JdkClientHttpRequestFactory(
                        HttpClient.newBuilder()
                                .followRedirects(HttpClient.Redirect.NEVER)
                                .connectTimeout(Duration.ofSeconds(3))
                                .build());
        factory.setReadTimeout(Duration.ofSeconds(5));
        client = RestClient.builder().requestFactory(factory).build();
    }

    public boolean configured() {
        return !properties.webhookUrl().isBlank();
    }

    /**
     * @param page where to look on the site, such as /admin/alerts
     * @return false when it did not arrive. The address of the channel is a secret, so no reason
     */
    public boolean send(String text, String page) {
        try {
            return client.post()
                    .uri(properties.webhookUrl())
                    .contentType(MediaType.APPLICATION_JSON)
                    // Nothing in the text may ring somebody.
                    .body(
                            Map.of(
                                    "content",
                                    "**BandUp** · "
                                            + text
                                            + "\n<"
                                            + properties.appUrl()
                                            + page
                                            + ">",
                                    "allowed_mentions",
                                    Map.of("parse", List.of())))
                    .exchange((req, res) -> res.getStatusCode().is2xxSuccessful());
        } catch (RuntimeException e) {
            return false;
        }
    }
}
