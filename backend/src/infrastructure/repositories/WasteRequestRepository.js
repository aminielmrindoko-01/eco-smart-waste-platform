const { prisma } = require('../database/prisma');

class WasteRequestRepository {
  create({ citizenId, locationData, requestData }) {
    return prisma.$transaction(async (tx) => {
      const location = await tx.location.create({ data: locationData });
      const request = await tx.wasteRequest.create({
        data: {
          ...requestData,
          citizenId,
          pickupLocationId: location.id,
        },
        include: {
          pickupLocation: true,
          citizen: { include: { user: true } },
        },
      });
      await tx.citizen.update({
        where: { id: citizenId },
        data: { totalRequests: { increment: 1 } },
      });
      return request;
    });
  }

  findById(id) {
    return prisma.wasteRequest.findUnique({
      where: { id },
      include: {
        pickupLocation: true,
        citizen: { include: { user: { select: { id: true, fullName: true, phone: true } } } },
        assignments: {
          include: {
            collector: { include: { user: { select: { id: true, fullName: true, phone: true } } } },
          },
          orderBy: { assignedAt: 'desc' },
        },
      },
    });
  }

  listByCitizen(citizenId) {
    return prisma.wasteRequest.findMany({
      where: { citizenId },
      include: { pickupLocation: true, assignments: true },
      orderBy: { submittedAt: 'desc' },
    });
  }

  listAll(filters = {}) {
    const where = {};
    if (filters.status) where.status = filters.status;
    return prisma.wasteRequest.findMany({
      where,
      include: {
        pickupLocation: true,
        citizen: { include: { user: { select: { id: true, fullName: true, phone: true } } } },
        assignments: {
          where: { status: { in: ['pending', 'accepted', 'in_progress'] } },
          include: {
            collector: { include: { user: { select: { id: true, fullName: true } } } },
          },
        },
      },
      orderBy: { submittedAt: 'desc' },
    });
  }

  updateStatus(id, status, extra = {}) {
    return prisma.wasteRequest.update({
      where: { id },
      data: { status, ...extra },
      include: { pickupLocation: true },
    });
  }
}

module.exports = { WasteRequestRepository };
