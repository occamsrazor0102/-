import { Router, Request, Response } from 'express';
import type { Logger } from 'pino';
import type { RelayerService } from '../services/relayer.js';

export function statusRouter(relayerService: RelayerService, logger: Logger): Router {
  const router = Router();

  // Get relayer status
  router.get('/', async (req: Request, res: Response) => {
    try {
      const info = await relayerService.getRelayerInfo();

      return res.json({
        status: 'operational',
        relayer: {
          address: info.address,
          balance: info.balance,
          pendingJobs: info.pendingCount,
          minFeePercent: info.minFeePercent,
        },
        supportedChains: [
          { id: 137, name: 'Polygon', domain: 1886350457 },
          { id: 1, name: 'Ethereum', domain: 6648936 },
          { id: 42161, name: 'Arbitrum', domain: 1634886255 },
          { id: 10, name: 'Optimism', domain: 1869640809 },
        ],
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      logger.error({ error: message }, 'Failed to get relayer status');

      return res.status(500).json({
        error: 'Failed to get relayer status',
      });
    }
  });

  // Get supported mixers
  router.get('/mixers', async (req: Request, res: Response) => {
    try {
      // This would typically be fetched from a database or configuration
      const mixers = [
        {
          token: 'USDC',
          denominations: ['100', '1000', '10000'],
          addresses: {
            '100': process.env.USDC_MIXER_100 || '0x0000000000000000000000000000000000000000',
            '1000': process.env.USDC_MIXER_1000 || '0x0000000000000000000000000000000000000000',
            '10000': process.env.USDC_MIXER_10000 || '0x0000000000000000000000000000000000000000',
          },
        },
        {
          token: 'WETH',
          denominations: ['0.1', '1', '10'],
          addresses: {
            '0.1': process.env.WETH_MIXER_01 || '0x0000000000000000000000000000000000000000',
            '1': process.env.WETH_MIXER_1 || '0x0000000000000000000000000000000000000000',
            '10': process.env.WETH_MIXER_10 || '0x0000000000000000000000000000000000000000',
          },
        },
      ];

      return res.json({ mixers });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      logger.error({ error: message }, 'Failed to get mixers');

      return res.status(500).json({
        error: 'Failed to get mixers',
      });
    }
  });

  return router;
}
