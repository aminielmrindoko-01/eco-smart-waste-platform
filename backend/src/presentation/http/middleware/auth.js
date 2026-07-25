const { AppError } = require('../../../domain/errors/AppError');
const { verifyToken } = require('../../../infrastructure/auth/jwt');
const { toApiRole } = require('../../../domain/constants/roles');

function authenticate(userRepository) {
  return async (req, _res, next) => {
    try {
      const header = req.headers.authorization;
      if (!header || !header.startsWith('Bearer ')) {
        throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
      }

      const token = header.slice(7);
      let payload;
      try {
        payload = verifyToken(token);
      } catch {
        throw new AppError('Invalid or expired token', 401, 'INVALID_TOKEN');
      }

      const user = await userRepository.findById(payload.sub);
      if (!user || user.status !== 'active') {
        throw new AppError('User not found or inactive', 401, 'UNAUTHORIZED');
      }

      req.user = {
        id: user.id,
        role: toApiRole(user.role.code),
        citizenId: user.citizen?.id || null,
        collectorId: user.collector?.id || null,
        fullName: user.fullName,
        phone: user.phone,
      };
      next();
    } catch (err) {
      next(err);
    }
  };
}

function authorize(...roles) {
  return (req, _res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return next(new AppError('Insufficient permissions', 403, 'FORBIDDEN'));
    }
    return next();
  };
}

module.exports = { authenticate, authorize };
