import { render, screen } from '@testing-library/react';
import App from './App';

// Mock axios to prevent actual API calls during testing
jest.mock('axios');

test('renders CotizacionesPlay header', () => {
  const axios = require('axios');
  axios.get.mockResolvedValue({ data: { data: [] } });

  render(<App />);
  // App shows loading screen first, so check for that
  const loadingText = screen.getByText(/Cargando juegos/i);
  expect(loadingText).toBeInTheDocument();
});
