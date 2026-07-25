const { AppError } = require('../../domain/errors/AppError');

class NotificationService {
  constructor(notificationRepository) {
    this.notifications = notificationRepository;
  }

  async notifyUser(userId, {
    titleEn,
    titleSw,
    bodyEn,
    bodySw,
    relatedType,
    relatedId,
    channel = 'in_app',
  }) {
    return this.notifications.create({
      userId,
      channel,
      titleEn,
      titleSw: titleSw || null,
      bodyEn,
      bodySw: bodySw || null,
      status: channel === 'in_app' ? 'sent' : 'pending',
      relatedType: relatedType || null,
      relatedId: relatedId || null,
      sentAt: channel === 'in_app' ? new Date() : null,
    });
  }

  async listForUser(userId, query = {}) {
    return this.notifications.listByUser(userId, {
      unreadOnly: query.unreadOnly === true || query.unreadOnly === 'true',
    });
  }

  async markRead(userId, notificationId) {
    const item = await this.notifications.findById(notificationId);
    if (!item) {
      throw new AppError('Notification not found', 404, 'NOT_FOUND');
    }
    if (item.userId !== userId) {
      throw new AppError('Access denied', 403, 'FORBIDDEN');
    }
    return this.notifications.markRead(notificationId);
  }
}

module.exports = { NotificationService };
