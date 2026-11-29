import { waitFor } from '@testing-library/react';

export const waitUntil = (condition: () => boolean) =>
  waitFor(() => {
    if (!condition()) throw new Error('Condition not met yet');
  });
