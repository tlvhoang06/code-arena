package com.codearena.common.api;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Public health endpoint for readiness checks and frontend connectivity verification.
 */
@RestController
@RequestMapping("/api")
public class HealthController {

    public record HealthResponse(String status, String service, String sandbox, String version) {
    }

    @GetMapping("/health")
    public HealthResponse health() {
        return new HealthResponse("UP", "codearena-backend", "go-judge", "0.1.0");
    }
}

