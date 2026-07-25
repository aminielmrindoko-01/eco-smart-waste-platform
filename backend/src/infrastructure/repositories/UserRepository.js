const { prisma } = require('../database/prisma');

class UserRepository {
  findRoleByCode(code) {
    return prisma.role.findUnique({ where: { code } });
  }

  findByPhone(phone) {
    return prisma.user.findUnique({
      where: { phone },
      include: { role: true, citizen: true, collector: true },
    });
  }

  findByEmail(email) {
    if (!email) return null;
    return prisma.user.findUnique({
      where: { email },
      include: { role: true, citizen: true, collector: true },
    });
  }

  findById(id) {
    return prisma.user.findUnique({
      where: { id },
      include: { role: true, citizen: true, collector: true },
    });
  }

  async createWithProfile({ userData, roleCode, collectorExtras }) {
    return prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: userData,
        include: { role: true },
      });

      if (roleCode === 'citizen') {
        await tx.citizen.create({ data: { userId: user.id } });
      }

      if (roleCode === 'collector') {
        await tx.collector.create({
          data: {
            userId: user.id,
            collectorType: collectorExtras?.collectorType || 'formal',
            employeeCode: collectorExtras?.employeeCode || null,
            zoneCode: collectorExtras?.zoneCode || null,
            availability: 'available',
            isVerified: false,
          },
        });
      }

      return tx.user.findUnique({
        where: { id: user.id },
        include: { role: true, citizen: true, collector: true },
      });
    });
  }

  updateLastLogin(id) {
    return prisma.user.update({
      where: { id },
      data: { lastLoginAt: new Date() },
    });
  }
}

module.exports = { UserRepository };
