package com.codearena.modules.submission.judge;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpServerErrorException;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import java.net.http.HttpClient;
import java.net.http.HttpTimeoutException;
import java.time.Duration;
import java.util.List;
import java.util.Map;

/**
 * REST adapter for go-judge. Every call gets {@code timeout-seconds} (15 by default) to connect and to
 * answer. Connection failures and 5xx answers are retried up to {@code max-retries} (3) times (NFR-07,
 * U003 A9). A timeout is not retried, so an unresponsive judge fails the submission after one timeout
 * (U003 A8). Whatever goes wrong surfaces as {@link GoJudgeException}, which the worker records as a
 * system error, never as a verdict about the code.
 */
@Component
class HttpGoJudgeClient implements GoJudgeClient {

    private static final Logger log = LoggerFactory.getLogger(HttpGoJudgeClient.class);

    private final RestClient http;
    private final int maxRetries;

    HttpGoJudgeClient(
            @Value("${app.go-judge.url:http://localhost:5050}") String url,
            @Value("${app.go-judge.timeout-seconds:15}") int timeoutSeconds,
            @Value("${app.go-judge.max-retries:3}") int maxRetries
    ) {
        HttpClient client = HttpClient.newBuilder()
                .version(HttpClient.Version.HTTP_1_1)
                .connectTimeout(Duration.ofSeconds(timeoutSeconds))
                .build();
        JdkClientHttpRequestFactory factory = new JdkClientHttpRequestFactory(client);
        factory.setReadTimeout(Duration.ofSeconds(timeoutSeconds));
        this.http = RestClient.builder().baseUrl(url).requestFactory(factory).build();
        this.maxRetries = maxRetries;
    }

    @Override
    public GoJudgeResult run(GoJudgeCommand command) {
        for (int attempt = 0; ; attempt++) {
            try {
                List<GoJudgeResult> results = http.post()
                        .uri("/run")
                        .contentType(MediaType.APPLICATION_JSON)
                        .body(Map.of("cmd", List.of(command)))
                        .retrieve()
                        .body(new ParameterizedTypeReference<List<GoJudgeResult>>() {
                        });
                if (results == null || results.size() != 1) {
                    throw new GoJudgeException("go-judge returned an unexpected response");
                }
                return results.get(0);
            } catch (ResourceAccessException | HttpServerErrorException ex) {
                if (isTimeout(ex) || attempt >= maxRetries) {
                    throw new GoJudgeException("go-judge is unavailable", ex);
                }
                log.warn("go-judge call failed, retry {}/{}: {}", attempt + 1, maxRetries, ex.getMessage());
                pause(200L * (attempt + 1));
            } catch (RestClientException ex) {
                throw new GoJudgeException("go-judge rejected the request", ex);
            }
        }
    }

    @Override
    public void deleteFile(String fileId) {
        try {
            http.delete().uri("/file/{id}", fileId).retrieve().toBodilessEntity();
        } catch (RestClientException ex) {
            log.warn("Could not delete go-judge file {}: {}", fileId, ex.getMessage());
        }
    }

    private static boolean isTimeout(Throwable ex) {
        for (Throwable cause = ex; cause != null; cause = cause.getCause()) {
            if (cause instanceof HttpTimeoutException) {
                return true;
            }
        }
        return false;
    }

    private static void pause(long millis) {
        try {
            Thread.sleep(millis);
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            throw new GoJudgeException("Interrupted while waiting for go-judge", ex);
        }
    }
}
