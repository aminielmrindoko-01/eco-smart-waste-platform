const express = require('express');
const { asyncHandler, validate } = require('../middleware/errorHandler');
const { authenticate, authorize } = require('../middleware/auth');
const {
  registerSchema,
  loginSchema,
  createWasteRequestSchema,
  assignSchema,
  completeTaskSchema,
} = require('../validators/schemas');

function buildRoutes(container) {
  const router = express.Router();
  const authMw = authenticate(container.userRepository);

  const {
    authController,
    wasteRequestController,
    assignmentController,
    notificationController,
  } = container.controllers;

  // ---- Auth ----
  router.post(
    '/auth/register',
    validate(registerSchema),
    asyncHandler(authController.register)
  );
  router.post(
    '/auth/login',
    validate(loginSchema),
    asyncHandler(authController.login)
  );
  router.get('/auth/me', authMw, asyncHandler(authController.me));

  // ---- Waste requests ----
  router.post(
    '/waste-requests',
    authMw,
    authorize('citizen'),
    validate(createWasteRequestSchema),
    asyncHandler(wasteRequestController.create)
  );
  router.get(
    '/waste-requests',
    authMw,
    authorize('citizen', 'collector', 'admin'),
    asyncHandler(wasteRequestController.list)
  );
  router.get(
    '/waste-requests/:id',
    authMw,
    authorize('citizen', 'collector', 'admin'),
    asyncHandler(wasteRequestController.getById)
  );

  // ---- Collectors (admin) ----
  router.get(
    '/collectors',
    authMw,
    authorize('admin'),
    asyncHandler(assignmentController.listCollectors)
  );

  // ---- Assignments ----
  router.post(
    '/assignments',
    authMw,
    authorize('admin'),
    validate(assignSchema),
    asyncHandler(assignmentController.assign)
  );
  router.get(
    '/assignments/my-tasks',
    authMw,
    authorize('collector'),
    asyncHandler(assignmentController.myTasks)
  );
  router.patch(
    '/assignments/:id/accept',
    authMw,
    authorize('collector'),
    asyncHandler(assignmentController.accept)
  );
  router.patch(
    '/assignments/:id/start',
    authMw,
    authorize('collector'),
    asyncHandler(assignmentController.start)
  );
  router.patch(
    '/assignments/:id/complete',
    authMw,
    authorize('collector'),
    validate(completeTaskSchema),
    asyncHandler(assignmentController.complete)
  );

  // ---- Notifications ----
  router.get(
    '/notifications',
    authMw,
    asyncHandler(notificationController.list)
  );
  router.patch(
    '/notifications/:id/read',
    authMw,
    asyncHandler(notificationController.markRead)
  );

  return router;
}

module.exports = { buildRoutes };
