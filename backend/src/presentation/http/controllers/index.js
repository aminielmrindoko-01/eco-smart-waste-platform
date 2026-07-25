function AuthController(authService) {
  return {
    register: async (req, res) => {
      const result = await authService.register(req.body);
      res.status(201).json({ success: true, data: result });
    },

    login: async (req, res) => {
      const result = await authService.login(req.body);
      res.status(200).json({ success: true, data: result });
    },

    me: async (req, res) => {
      const user = await authService.me(req.user.id);
      res.status(200).json({ success: true, data: user });
    },
  };
}

function WasteRequestController(wasteRequestService) {
  return {
    create: async (req, res) => {
      const request = await wasteRequestService.create(req.user, req.body);
      res.status(201).json({ success: true, data: request });
    },

    list: async (req, res) => {
      const items = await wasteRequestService.list(req.user, req.query);
      res.status(200).json({ success: true, data: items });
    },

    getById: async (req, res) => {
      const item = await wasteRequestService.getById(req.params.id, req.user);
      res.status(200).json({ success: true, data: item });
    },
  };
}

function AssignmentController(assignmentService) {
  return {
    assign: async (req, res) => {
      const assignment = await assignmentService.assign({
        adminUser: req.user,
        ...req.body,
      });
      res.status(201).json({ success: true, data: assignment });
    },

    listCollectors: async (req, res) => {
      const collectors = await assignmentService.listCollectors(req.user);
      res.status(200).json({ success: true, data: collectors });
    },

    myTasks: async (req, res) => {
      const tasks = await assignmentService.myTasks(req.user);
      res.status(200).json({ success: true, data: tasks });
    },

    accept: async (req, res) => {
      const task = await assignmentService.acceptTask(req.user, req.params.id);
      res.status(200).json({ success: true, data: task });
    },

    start: async (req, res) => {
      const task = await assignmentService.startTask(req.user, req.params.id);
      res.status(200).json({ success: true, data: task });
    },

    complete: async (req, res) => {
      const task = await assignmentService.completeTask(req.user, req.params.id, req.body);
      res.status(200).json({ success: true, data: task });
    },
  };
}

function NotificationController(notificationService) {
  return {
    list: async (req, res) => {
      const items = await notificationService.listForUser(req.user.id, req.query);
      res.status(200).json({ success: true, data: items });
    },

    markRead: async (req, res) => {
      const item = await notificationService.markRead(req.user.id, req.params.id);
      res.status(200).json({ success: true, data: item });
    },
  };
}

module.exports = {
  AuthController,
  WasteRequestController,
  AssignmentController,
  NotificationController,
};
