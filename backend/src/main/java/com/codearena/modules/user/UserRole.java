package com.codearena.modules.user;

/**
 * RBAC user roles matching {@code users.role} check constraint in V2 schema.
 */
public enum UserRole {
    CODER,
    SETTER,
    ORGANIZER,
    ADMIN
}
