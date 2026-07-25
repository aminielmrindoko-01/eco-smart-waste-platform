const { AppError } = require('../../domain/errors/AppError');
const { toApiRole, toDbRole } = require('../../domain/constants/roles');
const { hashPassword, comparePassword } = require('../../infrastructure/auth/password');
const { signToken } = require('../../infrastructure/auth/jwt');

function sanitizeUser(user) {
  return {
    id: user.id,
    email: user.email,
    phone: user.phone,
    fullName: user.fullName,
    preferredLang: user.preferredLang,
    status: user.status,
    role: toApiRole(user.role.code),
    citizenId: user.citizen?.id || null,
    collectorId: user.collector?.id || null,
    createdAt: user.createdAt,
  };
}

class AuthService {
  constructor(userRepository) {
    this.users = userRepository;
  }

  async register({ fullName, phone, email, password, role, preferredLang, collectorType, zoneCode }) {
    const apiRole = role || 'citizen';
    if (!['citizen', 'collector', 'admin'].includes(apiRole)) {
      throw new AppError('Role must be citizen, collector, or admin', 400, 'INVALID_ROLE');
    }

    const existingPhone = await this.users.findByPhone(phone);
    if (existingPhone) {
      throw new AppError('Phone number already registered', 409, 'PHONE_EXISTS');
    }

    if (email) {
      const existingEmail = await this.users.findByEmail(email);
      if (existingEmail) {
        throw new AppError('Email already registered', 409, 'EMAIL_EXISTS');
      }
    }

    const dbRoleCode = toDbRole(apiRole);
    const roleRecord = await this.users.findRoleByCode(dbRoleCode);
    if (!roleRecord) {
      throw new AppError('Role not configured. Run database seed.', 500, 'ROLE_MISSING');
    }

    const passwordHash = await hashPassword(password);
    const user = await this.users.createWithProfile({
      userData: {
        roleId: roleRecord.id,
        email: email || null,
        phone,
        passwordHash,
        fullName,
        preferredLang: preferredLang || 'en',
        status: 'active',
      },
      roleCode: apiRole === 'admin' ? 'admin' : apiRole,
      collectorExtras:
        apiRole === 'collector'
          ? { collectorType: collectorType || 'formal', zoneCode: zoneCode || null }
          : undefined,
    });

    const token = signToken({
      sub: user.id,
      role: toApiRole(user.role.code),
    });

    return { user: sanitizeUser(user), token };
  }

  async login({ phone, email, password }) {
    if (!phone && !email) {
      throw new AppError('Phone or email is required', 400, 'IDENTIFIER_REQUIRED');
    }

    const user = phone
      ? await this.users.findByPhone(phone)
      : await this.users.findByEmail(email);

    if (!user) {
      throw new AppError('Invalid credentials', 401, 'INVALID_CREDENTIALS');
    }

    if (user.status !== 'active') {
      throw new AppError('Account is not active', 403, 'ACCOUNT_INACTIVE');
    }

    const valid = await comparePassword(password, user.passwordHash);
    if (!valid) {
      throw new AppError('Invalid credentials', 401, 'INVALID_CREDENTIALS');
    }

    await this.users.updateLastLogin(user.id);

    const token = signToken({
      sub: user.id,
      role: toApiRole(user.role.code),
    });

    return { user: sanitizeUser(user), token };
  }

  async me(userId) {
    const user = await this.users.findById(userId);
    if (!user) {
      throw new AppError('User not found', 404, 'USER_NOT_FOUND');
    }
    return sanitizeUser(user);
  }
}

module.exports = { AuthService, sanitizeUser };
