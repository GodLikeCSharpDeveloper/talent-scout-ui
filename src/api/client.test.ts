import { describe, expect, it, vi } from 'vitest';
import { readAll, type Api } from './client';

describe('readAll', () => {
  it('reads beyond the first 100 records without dropping the query filter', async () => {
    // Arrange
    const api = vi
      .fn()
      .mockResolvedValueOnce(Array.from({ length: 100 }, (_, i) => ({ id: i })))
      .mockResolvedValueOnce([{ id: 100 }]);

    // Act
    const records = await readAll(api as Api, '/api/interviews?campaignId=123');

    // Assert
    expect(records).toHaveLength(101);
    expect(api.mock.calls).toEqual([
      ['/api/interviews?campaignId=123&page=1&pageSize=100'],
      ['/api/interviews?campaignId=123&page=2&pageSize=100'],
    ]);
  });

  it('does not convert a partial failed load into a successful total', async () => {
    // Arrange
    const api = vi
      .fn()
      .mockResolvedValueOnce(new Array(100).fill({ id: 1 }))
      .mockRejectedValueOnce(new Error('connection lost'));

    // Act
    const result = readAll(api as Api, '/api/campaigns');

    // Assert
    await expect(result).rejects.toThrow('connection lost');
  });
});
