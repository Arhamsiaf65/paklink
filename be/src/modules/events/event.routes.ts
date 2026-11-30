import { Router } from 'express';
import multer from 'multer';
import { createEvent, getEvents, getEventDashboard, getEventIncidents, resolveEventIncident, getEventStaff, createEventStaff, getCoreAllEvents, approveEventPayment, updateEvent, confirmEventPayment, startEventCheckout } from './event.controller.js';
import { registerVehicle, getVehicles, requestGateEntry, confirmGateEntry, overrideGateEntry, exitGate, getParking, saveParkingLayout, scanPlate } from './gate.controller.js';
import { requireAuth } from '../../middleware/auth.middleware.js';

import { requireAdminAuth } from '../../middleware/adminAuth.middleware.js';
import { requireEventAccess } from './event.access.js';
import { getMyDuties, getMyEventAccess } from './staff-access.controller.js';
import { streamCopilot } from '../ai/copilot/copilot.controller.js';
import { getEventBriefing } from '../ai/briefing/briefing.controller.js';

const router = Router();
const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024 } // 5MB limit
});

// Core Admin Endpoints (Protected by Admin Auth)
router.get('/core/all', requireAdminAuth, getCoreAllEvents);
router.patch('/core/approve/:eventId', requireAdminAuth, approveEventPayment);

// Standard User Endpoints (Protected by User Auth)
router.use(requireAuth);

router.post('/', createEvent);
router.get('/', getEvents);
router.get('/duties', getMyDuties);

router.patch('/:eventId', requireEventAccess('manage'), updateEvent);
router.post('/:eventId/payment/checkout', requireEventAccess('manage'), startEventCheckout);
router.post('/:eventId/payment/confirm', requireEventAccess('manage'), confirmEventPayment);

router.get('/:eventId/access', requireEventAccess('view'), getMyEventAccess);
router.get('/:eventId/dashboard', requireEventAccess('view'), getEventDashboard);
router.get('/:eventId/incidents', requireEventAccess('incidents'), getEventIncidents);
router.patch('/:eventId/incidents/:incidentId/resolve', requireEventAccess('incidents'), resolveEventIncident);

router.get('/:eventId/staff', requireEventAccess('manage'), getEventStaff);
router.post('/:eventId/staff', requireEventAccess('manage'), createEventStaff);

router.get('/:eventId/vehicles', requireEventAccess('gate', 'exit'), getVehicles);
router.post('/:eventId/vehicles', requireEventAccess('gate'), registerVehicle);

// The Copilot: streamed answers about this event; each tool re-checks the permission it needs.
router.get('/:eventId/briefing', requireEventAccess('view'), getEventBriefing);
router.post('/:eventId/copilot', requireEventAccess('view'), streamCopilot);
router.get('/:eventId/parking', requireEventAccess('view'), getParking);
router.put('/:eventId/parking', requireEventAccess('manage'), saveParkingLayout);

// Gate Endpoints: walk-in entry needs a verified driver number (a texted code) unless the car is recognised.
router.post('/:eventId/gate/entry', requireEventAccess('gate'), requestGateEntry);
router.post('/:eventId/gate/entry/:entryId/confirm', requireEventAccess('gate'), confirmGateEntry);
router.post('/:eventId/gate/entry/override', requireEventAccess('manage'), overrideGateEntry);
router.post('/:eventId/gate/exit', requireEventAccess('gate', 'exit'), exitGate);
router.post('/:eventId/gate/scan-plate', requireEventAccess('gate', 'exit'), upload.single('image'), scanPlate);

export default router;
