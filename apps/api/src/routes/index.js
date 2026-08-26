import { Router } from 'express';
import healthCheck from './health-check.js';
import payments from './payments.js';
import orders from './orders.js';

const router = Router();

export default () => {
    router.get('/health', healthCheck);

    // Payments system (checkout, orders, transactions, admin, webhooks)
    router.use('/payments', payments);

    // Order system (create, tracking, status, history, reporting, delivery zones)
    router.use('/orders', orders);

    return router;
};
