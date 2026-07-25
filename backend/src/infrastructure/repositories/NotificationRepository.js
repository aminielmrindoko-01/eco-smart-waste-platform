const { prisma } = require('../database/prisma');

class NotificationRepository {
  create(data) {
    return prisma.notification.create({ data });
  }

  createMany(items) {
    return prisma.notification.createMany({ data: items });
  }

  listByUser(userId, { unreadOnly = false } = {}) {
    const where = { userId };
    if (unreadOnly) {
      where.status = { not: 'read' };
    }
    return prisma.notification.findMany({
      where,
      orderBy: { createdAt: 'desc' },
    });
  }

  findById(id) {
    return prisma.notification.findUnique({ where: { id } });
  }

  markRead(id) {
    return prisma.notification.update({
      where: { id },
      data: { status: 'read', readAt: new Date() },
    });
  }
}

module.exports = { NotificationRepository };
