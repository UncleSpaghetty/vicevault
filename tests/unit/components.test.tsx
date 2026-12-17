import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { SearchBar } from '../../src/components/ui/SearchBar';
import { VehicleImage } from '../../src/components/vehicles/VehicleImage';

describe('shared components', () => {
  it('exposes a real search input and clear action', async () => {
    const onChange = vi.fn();
    const { rerender } = render(
      <SearchBar value="" onChange={onChange} placeholder="Search vehicles" />,
    );
    await userEvent.type(screen.getByRole('searchbox'), 'Comet');
    expect(onChange).toHaveBeenCalled();
    rerender(<SearchBar value="Comet" onChange={onChange} placeholder="Search vehicles" />);
    await userEvent.click(screen.getByRole('button', { name: /clear search/i }));
    expect(onChange).toHaveBeenLastCalledWith('');
  });

  it('renders a non-broken fallback when no image exists', () => {
    render(<VehicleImage fallbackName="Unknown car" fallbackCategory="Sports" />);
    expect(screen.getByRole('img', { name: /unknown car image unavailable/i })).toBeInTheDocument();
  });
});
