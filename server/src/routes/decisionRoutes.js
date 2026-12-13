import { Router } from 'express';
import * as c from '../controllers/decisionController.js';
import { validate, validateId } from '../middleware/validate.js';
import { createSchema, updateSchema, statusSchema, supersedeSchema, listQuerySchema } from '../controllers/schemas.js';

const router = Router();

// Static routes must be declared before "/:id".
router.get('/stats', c.stats);
router.get('/timeline', c.timeline);

router.route('/').get(validate(listQuerySchema, 'query'), c.list).post(validate(createSchema), c.create);

router.use('/:id', validateId);
router.route('/:id').get(c.getOne).patch(validate(updateSchema), c.update).delete(c.remove);
router.patch('/:id/status', validate(statusSchema), c.changeStatus);
router.post('/:id/supersede', validate(supersedeSchema), c.supersede);

export default router;
