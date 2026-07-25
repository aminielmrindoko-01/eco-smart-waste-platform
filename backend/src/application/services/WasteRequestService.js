const { AppError } = require('../../domain/errors/AppError');

function generateRequestNumber() {
  const stamp = Date.now().toString(36).toUpperCase();
  const rand = Math.floor(Math.random() * 1000)
    .toString()
    .padStart(3, '0');
  return `WR-${stamp}-${rand}`;
}

class WasteRequestService {
  constructor(wasteRequestRepository, notificationService) {
    this.requests = wasteRequestRepository;
    this.notifications = notificationService;
  }

  async create(citizenProfile, payload) {
    if (!citizenProfile?.citizenId) {
      throw new AppError('Only citizens can create waste requests', 403, 'CITIZEN_REQUIRED');
    }

    const {
      latitude,
      longitude,
      addressLine,
      ward,
      city,
      region,
      category,
      quantityEstimate,
      quantityUnit,
      description,
      imageUrl,
      priority,
      preferredPickupAt,
      label,
    } = payload;

    const request = await this.requests.create({
      citizenId: citizenProfile.citizenId,
      locationData: {
        label: label || 'Pickup point',
        locationType: 'pickup_point',
        addressLine: addressLine || null,
        ward: ward || null,
        city: city || null,
        region: region || null,
        countryCode: 'TZ',
        latitude,
        longitude,
      },
      requestData: {
        requestNumber: generateRequestNumber(),
        category: category || 'mixed',
        quantityEstimate: quantityEstimate ?? null,
        quantityUnit: quantityUnit || 'kg',
        description: description || null,
        imageUrl: imageUrl || null,
        priority: priority || 'normal',
        status: 'submitted',
        preferredPickupAt: preferredPickupAt ? new Date(preferredPickupAt) : null,
      },
    });

    await this.notifications.notifyUser(citizenProfile.id, {
      titleEn: 'Waste request submitted',
      titleSw: 'Ombi la taka limewasilishwa',
      bodyEn: `Your request ${request.requestNumber} was submitted successfully.`,
      bodySw: `Ombi lako ${request.requestNumber} limewasilishwa kikamilifu.`,
      relatedType: 'waste_request',
      relatedId: request.id,
    });

    return request;
  }

  async getById(id, actor) {
    const request = await this.requests.findById(id);
    if (!request) {
      throw new AppError('Waste request not found', 404, 'REQUEST_NOT_FOUND');
    }

    if (actor.role === 'citizen' && request.citizen.userId !== actor.id) {
      throw new AppError('Access denied', 403, 'FORBIDDEN');
    }

    return request;
  }

  async list(actor, filters = {}) {
    if (actor.role === 'citizen') {
      if (!actor.citizenId) {
        throw new AppError('Citizen profile missing', 400, 'PROFILE_MISSING');
      }
      return this.requests.listByCitizen(actor.citizenId);
    }

    // admin + collector can list (collector sees all open for context; assignments are primary)
    return this.requests.listAll(filters);
  }
}

module.exports = { WasteRequestService };
