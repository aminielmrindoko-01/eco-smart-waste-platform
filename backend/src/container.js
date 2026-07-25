const { UserRepository } = require('./infrastructure/repositories/UserRepository');
const { WasteRequestRepository } = require('./infrastructure/repositories/WasteRequestRepository');
const { AssignmentRepository } = require('./infrastructure/repositories/AssignmentRepository');
const { NotificationRepository } = require('./infrastructure/repositories/NotificationRepository');

const { AuthService } = require('./application/services/AuthService');
const { WasteRequestService } = require('./application/services/WasteRequestService');
const { AssignmentService } = require('./application/services/AssignmentService');
const { NotificationService } = require('./application/services/NotificationService');

const {
  AuthController,
  WasteRequestController,
  AssignmentController,
  NotificationController,
} = require('./presentation/http/controllers');

function createContainer() {
  const userRepository = new UserRepository();
  const wasteRequestRepository = new WasteRequestRepository();
  const assignmentRepository = new AssignmentRepository();
  const notificationRepository = new NotificationRepository();

  const notificationService = new NotificationService(notificationRepository);
  const authService = new AuthService(userRepository);
  const wasteRequestService = new WasteRequestService(
    wasteRequestRepository,
    notificationService
  );
  const assignmentService = new AssignmentService(
    assignmentRepository,
    wasteRequestRepository,
    notificationService
  );

  return {
    userRepository,
    services: {
      authService,
      wasteRequestService,
      assignmentService,
      notificationService,
    },
    controllers: {
      authController: AuthController(authService),
      wasteRequestController: WasteRequestController(wasteRequestService),
      assignmentController: AssignmentController(assignmentService),
      notificationController: NotificationController(notificationService),
    },
  };
}

module.exports = { createContainer };
