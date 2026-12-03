module.exports = (con, DataTypes) => {
  const EmailChangeRequest = con.define(
    "email_change_requests",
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
      oldEmail: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      codeHash: {
        type: DataTypes.STRING(128),
        allowNull: true,
      },
      codeExpiresAt: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      attempts: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      verifiedTokenHash: {
        type: DataTypes.STRING(128),
        allowNull: true,
      },
      verifiedExpiresAt: {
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
      ipAddress: {
        type: DataTypes.STRING(64),
        allowNull: true,
      },
    },
    {
      indexes: [
        { fields: ["userId"] },
        { fields: ["userId", "consumedAt"] },
      ],
    },
  );
  return EmailChangeRequest;
};
