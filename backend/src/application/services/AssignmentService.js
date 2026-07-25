const { AppError } = require('../../domain/errors/AppError');

class AssignmentService {
  constructor(assignmentRepository, wasteRequestRepository, notificationService) {
    this.assignments = assignmentRepository;
    this.requests = wasteRequestRepository;
    this.notifications = notificationService;
  }

  async assign({ adminUser, wasteRequestId, collectorId, reason, method }) {
    if (adminUser.role !== 'admin') {
      throw new AppError('Only admins can assign collectors', 403, 'ADMIN_REQUIRED');
    }

    const request = await this.requests.findById(wasteRequestId);
    if (!request) {
      throw new AppError('Waste request not found', 404, 'REQUEST_NOT_FOUND');
    }

    if (['cancelled', 'rejected', 'closed', 'collected', 'recycled', 'disposed'].includes(request.status)) {
      throw new AppError('Request cannot be assigned in its current status', 400, 'INVALID_STATUS');
    }

    const collector = await this.assignments.findCollectorById(collectorId);
    if (!collector) {
      throw new AppError('Collector not found', 404, 'COLLECTOR_NOT_FOUND');
    }

    const active = await this.assignments.findActiveForRequest(wasteRequestId);
    if (active) {
      throw new AppError('Request already has an active assignment', 409, 'ASSIGNMENT_EXISTS');
    }

    const assignment = await this.assignments.create({
      wasteRequestId,
      collectorId,
      assignedById: adminUser.id,
      method: method || 'manual',
      status: 'pending',
      reason: reason || null,
    });

    await this.requests.updateStatus(wasteRequestId, 'assigned');

    await this.notifications.notifyUser(collector.userId, {
      titleEn: 'New collection task',
      titleSw: 'Kazi mpya ya ukusanyaji',
      bodyEn: `You were assigned request ${request.requestNumber}.`,
      bodySw: `Umepewa ombi ${request.requestNumber}.`,
      relatedType: 'assignment',
      relatedId: assignment.id,
      channel: 'in_app',
    });

    // Also SMS-ready channel entry for low connectivity (queued as pending)
    await this.notifications.notifyUser(collector.userId, {
      titleEn: 'New collection task',
      titleSw: 'Kazi mpya ya ukusanyaji',
      bodyEn: `EcoSmart: Assigned ${request.requestNumber}. Open app for details.`,
      bodySw: `EcoSmart: Umepewa ${request.requestNumber}. Fungua app.`,
      relatedType: 'assignment',
      relatedId: assignment.id,
      channel: 'sms',
    });

    const citizenUserId = request.citizen?.userId || request.citizen?.user?.id;
    if (citizenUserId) {
      await this.notifications.notifyUser(citizenUserId, {
        titleEn: 'Collector assigned',
        titleSw: 'Mkusanyaji ametengwa',
        bodyEn: `A collector was assigned to ${request.requestNumber}.`,
        bodySw: `Mkusanyaji ametengwa kwa ${request.requestNumber}.`,
        relatedType: 'waste_request',
        relatedId: request.id,
      });
    }

    return assignment;
  }

  async listCollectors(adminUser) {
    if (adminUser.role !== 'admin') {
      throw new AppError('Only admins can list collectors', 403, 'ADMIN_REQUIRED');
    }
    return this.assignments.listCollectors();
  }

  async myTasks(collectorUser) {
    if (collectorUser.role !== 'collector') {
      throw new AppError('Only collectors can view tasks', 403, 'COLLECTOR_REQUIRED');
    }
    if (!collectorUser.collectorId) {
      throw new AppError('Collector profile missing', 400, 'PROFILE_MISSING');
    }
    return this.assignments.listByCollector(collectorUser.collectorId);
  }

  async acceptTask(collectorUser, assignmentId) {
    const assignment = await this._getOwnedAssignment(collectorUser, assignmentId);
    if (assignment.status !== 'pending') {
      throw new AppError('Only pending assignments can be accepted', 400, 'INVALID_STATUS');
    }

    const updated = await this.assignments.update(assignmentId, {
      status: 'accepted',
      acceptedAt: new Date(),
    });

    await this.requests.updateStatus(assignment.wasteRequestId, 'assigned');
    return updated;
  }

  async startTask(collectorUser, assignmentId) {
    const assignment = await this._getOwnedAssignment(collectorUser, assignmentId);
    if (!['pending', 'accepted'].includes(assignment.status)) {
      throw new AppError('Assignment cannot be started', 400, 'INVALID_STATUS');
    }

    const updated = await this.assignments.update(assignmentId, {
      status: 'in_progress',
      startedAt: new Date(),
      acceptedAt: assignment.acceptedAt || new Date(),
    });

    await this.requests.updateStatus(assignment.wasteRequestId, 'en_route');
    return updated;
  }

  async completeTask(collectorUser, assignmentId, payload) {
    const assignment = await this._getOwnedAssignment(collectorUser, assignmentId);
    if (!['accepted', 'in_progress', 'pending'].includes(assignment.status)) {
      throw new AppError('Assignment cannot be completed', 400, 'INVALID_STATUS');
    }

    const completed = await this.assignments.completeTask(assignmentId, payload);

    const request = await this.requests.findById(completed.wasteRequestId);
    const citizenUserId = request?.citizen?.userId || request?.citizen?.user?.id;

    if (citizenUserId) {
      await this.notifications.notifyUser(citizenUserId, {
        titleEn: 'Collection completed',
        titleSw: 'Ukusanyaji umekamilika',
        bodyEn: `Request ${request.requestNumber} was collected successfully.`,
        bodySw: `Ombi ${request.requestNumber} limekusanywa kikamilifu.`,
        relatedType: 'waste_request',
        relatedId: request.id,
      });
    }

    return completed;
  }

  async _getOwnedAssignment(collectorUser, assignmentId) {
    if (collectorUser.role !== 'collector') {
      throw new AppError('Only collectors can update tasks', 403, 'COLLECTOR_REQUIRED');
    }

    const assignment = await this.assignments.findById(assignmentId);
    if (!assignment) {
      throw new AppError('Assignment not found', 404, 'ASSIGNMENT_NOT_FOUND');
    }

    if (assignment.collectorId !== collectorUser.collectorId) {
      throw new AppError('Access denied', 403, 'FORBIDDEN');
    }

    return assignment;
  }
}

module.exports = { AssignmentService };
