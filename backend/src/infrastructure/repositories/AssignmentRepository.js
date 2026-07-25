const { prisma } = require('../database/prisma');

class AssignmentRepository {
  findActiveForRequest(wasteRequestId) {
    return prisma.assignment.findFirst({
      where: {
        wasteRequestId,
        status: { in: ['pending', 'accepted', 'in_progress'] },
      },
    });
  }

  findById(id) {
    return prisma.assignment.findUnique({
      where: { id },
      include: {
        wasteRequest: { include: { pickupLocation: true, citizen: true } },
        collector: { include: { user: { select: { id: true, fullName: true, phone: true } } } },
      },
    });
  }

  create(data) {
    return prisma.assignment.create({
      data,
      include: {
        wasteRequest: true,
        collector: { include: { user: { select: { id: true, fullName: true, phone: true } } } },
      },
    });
  }

  listByCollector(collectorId, status) {
    const where = { collectorId };
    if (status) where.status = status;
    return prisma.assignment.findMany({
      where,
      include: {
        wasteRequest: { include: { pickupLocation: true } },
      },
      orderBy: { assignedAt: 'desc' },
    });
  }

  update(id, data) {
    return prisma.assignment.update({
      where: { id },
      data,
      include: {
        wasteRequest: true,
        collector: { include: { user: true } },
      },
    });
  }

  findCollectorByUserId(userId) {
    return prisma.collector.findUnique({ where: { userId } });
  }

  findCollectorById(id) {
    return prisma.collector.findUnique({
      where: { id },
      include: { user: true },
    });
  }

  listCollectors() {
    return prisma.collector.findMany({
      include: {
        user: { select: { id: true, fullName: true, phone: true, email: true, status: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async completeTask(assignmentId, { proofImageUrl, beforeImageUrl, afterImageUrl, notes }) {
    return prisma.$transaction(async (tx) => {
      const assignment = await tx.assignment.update({
        where: { id: assignmentId },
        data: {
          status: 'completed',
          completedAt: new Date(),
          proofImageUrl: proofImageUrl || null,
          beforeImageUrl: beforeImageUrl || null,
          afterImageUrl: afterImageUrl || null,
          notes: notes || null,
        },
        include: { wasteRequest: true, collector: true },
      });

      await tx.wasteRequest.update({
        where: { id: assignment.wasteRequestId },
        data: {
          status: 'collected',
          collectedAt: new Date(),
        },
      });

      await tx.collector.update({
        where: { id: assignment.collectorId },
        data: {
          completedJobs: { increment: 1 },
          availability: 'available',
        },
      });

      return assignment;
    });
  }
}

module.exports = { AssignmentRepository };
