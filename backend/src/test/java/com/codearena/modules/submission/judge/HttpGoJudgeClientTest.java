package com.codearena.modules.submission.judge;

import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.io.IOException;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class HttpGoJudgeClientTest {

    private static final GoJudgeCommand COMMAND = new GoJudgeCommand(List.of("true"), List.of(), List.of(),
            1, 1, 1, 1, Map.of(), null, null);

    private final AtomicInteger calls = new AtomicInteger();
    private HttpServer server;

    @BeforeEach
    void startServer() throws IOException {
        server = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
        server.setExecutor(Executors.newCachedThreadPool());
    }

    @AfterEach
    void stopServer() {
        server.stop(0);
    }

    @Test
    void parsesARunResult() {
        respond(200, "[{\"status\":\"Accepted\",\"exitStatus\":0,\"time\":5,\"memory\":7,\"runTime\":9,"
                + "\"files\":{\"stdout\":\"3\"},\"fileIds\":{\"main\":\"ABC\"}}]", 0);

        GoJudgeResult result = client(5).run(COMMAND);

        assertThat(result.isAccepted()).isTrue();
        assertThat(result.output("stdout")).isEqualTo("3");
        assertThat(result.cachedFileId("main")).isEqualTo("ABC");
    }

    @Test
    void retriesServerErrorsThreeTimesThenGivesUp() {
        respond(500, "boom", 0);

        assertThatThrownBy(() -> client(5).run(COMMAND)).isInstanceOf(GoJudgeException.class);
        assertThat(calls).hasValue(4);
    }

    @Test
    void doesNotRetryATimeout() {
        respond(200, "[]", 3000);

        assertThatThrownBy(() -> client(1).run(COMMAND)).isInstanceOf(GoJudgeException.class);
        assertThat(calls).hasValue(1);
    }

    @Test
    void recoversWhenALaterAttemptSucceeds() {
        server.createContext("/run", exchange -> {
            int status = calls.incrementAndGet() <= 2 ? 503 : 200;
            reply(exchange, status, "[{\"status\":\"Accepted\",\"files\":{\"stdout\":\"ok\"}}]");
        });
        server.start();

        GoJudgeResult result = client(5).run(COMMAND);

        assertThat(result.output("stdout")).isEqualTo("ok");
        assertThat(calls).hasValue(3);
    }

    @Test
    void doesNotRetryARejectedRequest() {
        respond(400, "bad command", 0);

        assertThatThrownBy(() -> client(5).run(COMMAND)).isInstanceOf(GoJudgeException.class);
        assertThat(calls).hasValue(1);
    }

    @Test
    void anUnreadableAnswerIsAnErrorNeverAResult() {
        respond(200, "<html>proxy error</html>", 0);

        assertThatThrownBy(() -> client(5).run(COMMAND)).isInstanceOf(GoJudgeException.class);
        assertThat(calls).hasValue(1);
    }

    @Test
    void givesUpWhenNothingListensAfterThreeRetries() throws IOException {
        int port;
        try (var socket = new java.net.ServerSocket(0, 0, InetAddress.getLoopbackAddress())) {
            port = socket.getLocalPort();
        }
        HttpGoJudgeClient closed = new HttpGoJudgeClient("http://127.0.0.1:" + port, 5, 3);

        long started = System.nanoTime();
        assertThatThrownBy(() -> closed.run(COMMAND)).isInstanceOf(GoJudgeException.class);

        // 200 + 400 + 600 ms of pauses between the four attempts.
        assertThat((System.nanoTime() - started) / 1_000_000).isGreaterThanOrEqualTo(1_200);
    }

    private void respond(int status, String body, long delayMillis) {
        server.createContext("/run", exchange -> {
            calls.incrementAndGet();
            try {
                Thread.sleep(delayMillis);
            } catch (InterruptedException ex) {
                Thread.currentThread().interrupt();
            }
            reply(exchange, status, body);
        });
        server.start();
    }

    private static void reply(com.sun.net.httpserver.HttpExchange exchange, int status, String body)
            throws IOException {
        byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
        exchange.getResponseHeaders().add("Content-Type", "application/json");
        exchange.sendResponseHeaders(status, bytes.length);
        exchange.getResponseBody().write(bytes);
        exchange.close();
    }

    private HttpGoJudgeClient client(int timeoutSeconds) {
        String url = "http://" + server.getAddress().getHostString() + ":" + server.getAddress().getPort();
        return new HttpGoJudgeClient(url, timeoutSeconds, 3);
    }
}
