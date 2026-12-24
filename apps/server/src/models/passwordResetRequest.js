"use strict";

module.exports = (con, DataTypes) => {
  const PasswordResetRequest = con.define(
    "password_reset_requests",
    {
      id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      userId: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      email: {
        type: DataTypes.STRING(255),
        allowNull: false,
      },
      tokenHash: {
        type: DataTypes.STRING(128),
        allowNull: true,
      },
      codeHash: {
        type: DataTypes.STRING(128),
        allowNull: true,
      },
      expiresAt: {
        type: DataTypes.DATE,
        allowNull: false,
      },
      attempts: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      verifiedAt: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      consumedAt: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      lastSentAt: {
        type: DataTypes.DATE,
        allowNull: false,
      },
      triggerReason: {
        type: DataTypes.STRING(32),
        allowNull: false,
        defaultValue: "failed_login",
      },
      ipAddress: {
        type: DataTypes.STRING(64),
        allowNull: true,
      },
    },
    {
      indexes: [
        { name: "idx_pwd_reset_user", fields: ["userId"] },
        { name: "idx_pwd_reset_user_consumed", fields: ["userId", "consumedAt"] },
        { name: "idx_pwd_reset_token_hash", fields: ["tokenHash"] },
        { name: "idx_pwd_reset_expires", fields: ["expiresAt"] },
      ],
    },
  );
  return PasswordResetRequest;
};
