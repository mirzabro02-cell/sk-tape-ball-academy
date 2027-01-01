import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { AdmissionsForm } from './AdmissionsForm';

describe('AdmissionsForm', () => {
  it('renders student name, phone and submit button', () => {
    render(<AdmissionsForm />);
    expect(screen.getByLabelText(/student full name/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/contact number/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /submit inquiry/i })).toBeInTheDocument();
  });
});
