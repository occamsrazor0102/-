import { Router, Request, Response } from 'express';
import { z } from 'zod';
import type { Logger } from 'pino';
import type { RelayerService } from '../services/relayer.js';

// Validation schema for withdrawal request
const withdrawalSchema = z.object({
  mixerAddress: z.string().regex(/^0x[a-fA-F0-9]{40}$/),
  proof: z.array(z.string()).length(8),
  root: z.string().regex(/^0x[a-fA-F0-9]{64}$/),
  nullifierHash: z.string().regex(/^0x[a-fA-F0-9]{64}$/),
  recipient: z.string().regex(/^0x[a-fA-F0-9]{40}$/),
  fee: z.string(),
  destinationDomain: z.number().optional(),
});

export function withdrawalRouter(relayerService: RelayerService, logger: Logger): Router {
  const router = Router();

  // Submit withdrawal request
  router.post('/', async (req: Request, res: Response) => {
    try {
      // Validate request body
      const validationResult = withdrawalSchema.safeParse(req.body);

      if (!validationResult.success) {
        return res.status(400).json({
          error: 'Invalid request',
          details: validationResult.error.errors,
        });
      }

      const params = validationResult.data;

      // Submit to relayer service
      const result = await relayerService.submitWithdrawal(params);

      logger.info({ id: result.id, recipient: params.recipient }, 'Withdrawal request accepted');

      return res.status(202).json({
        id: result.id,
        status: 'pending',
        message: 'Withdrawal request submitted successfully',
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      logger.error({ error: message }, 'Failed to submit withdrawal');

      return res.status(400).json({
        error: message,
      });
    }
  });

  // Get withdrawal status by ID
  router.get('/:id', async (req: Request, res: Response) => {
    try {
      const { id } = req.params;

      const request = await relayerService.getStatus(id);

      if (!request) {
        return res.status(404).json({
          error: 'Withdrawal request not found',
        });
      }

      return res.json({
        id: request.id,
        status: request.status,
        txHash: request.txHash,
        error: request.error,
        createdAt: request.createdAt,
        updatedAt: request.updatedAt,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      logger.error({ error: message }, 'Failed to get withdrawal status');

      return res.status(500).json({
        error: 'Failed to get withdrawal status',
      });
    }
  });

  return router;
}
