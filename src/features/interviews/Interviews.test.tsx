// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { InterviewsPage } from './Interviews';
import { fakeChrome } from '../../test/chrome';
import { renderWithApp } from '../../test/render';

const interview = {
  enrollmentId: 'e1',
  provider: 'calendly',
  startsAt: '2099-01-10T10:00:00Z',
  endsAt: '2099-01-10T10:30:00Z',
};

describe('InterviewsPage', () => {
  it('marks a cancelled interview and leaves it out of the booked count', async () => {
    // Arrange
    const { api } = fakeChrome();
    api.runtime.sendMessage.mockImplementation(async ({ request }) => {
      if (request.path.startsWith('/api/interviews'))
        return {
          ok: true,
          data: [
            { ...interview, id: 'i1', cancelledAt: null },
            { ...interview, id: 'i2', cancelledAt: '2026-12-24T10:00:00Z' },
          ],
        };
      if (request.path.startsWith('/api/campaigns?'))
        return { ok: true, data: [{ id: 'c1', name: 'Campaign', jobTitle: '.NET' }] };
      return { ok: true, data: [] };
    });

    // Act
    renderWithApp(<InterviewsPage />);

    // Assert
    expect(await screen.findByText('Cancelled')).toBeTruthy();
    expect(screen.getAllByText('Scheduled')).toHaveLength(1);
    expect(document.querySelector('.section-title .count')?.textContent).toBe('1');
  });
});
