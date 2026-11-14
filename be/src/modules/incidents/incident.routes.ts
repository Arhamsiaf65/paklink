import { Router } from 'express';
import { createIncident, getChatSession } from './incident.controller.js';
import { forgetDriver } from '../events/gate.controller.js';
import { confirmRegistration, requestRegistration } from '../events/self-registration.controller.js';
import { eventRegistrationRateLimit } from '../../config/rateLimits.js';
import { createRateLimiter } from '../../middleware/rateLimit.middleware.js';

const router = Router();

// Public routes for attendees to report issues
router.post('/public/events/:publicToken/incidents', createIncident);

// Secure route to load chat interface session
router.get('/public/events/contact/:sessionToken', getChatSession);

// Drivers register their own car by scanning the event's QR code. Each request texts a code (it costs money), so both steps are limited per IP.
const registrationRequestLimiter = createRateLimiter({ name: 'event-register-request', ...eventRegistrationRateLimit, message: 'Too many registration attempts from this connection.' });
const registrationConfirmLimiter = createRateLimiter({ name: 'event-register-confirm', windowSeconds: 60, maxRequests: 20, message: 'Too many codes tried from this connection.' });
router.post('/public/events/:publicToken/registrations', registrationRequestLimiter, requestRegistration);
router.post('/public/events/:publicToken/registrations/confirm', registrationConfirmLimiter, confirmRegistration);

// Opened from the "forget me" link in a driver's text message
router.post('/public/drivers/forget/:token', forgetDriver);

export default router;
