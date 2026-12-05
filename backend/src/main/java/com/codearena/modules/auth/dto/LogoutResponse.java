package com.codearena.modules.auth.dto;

/**
 * Response payload for {@code POST /api/auth/logout} (`200 OK`).
 */
public record LogoutResponse(String message) {
}
