import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { BrowserRouter } from 'react-router-dom'
import { Login } from '../pages/Login'

// Hoisted mock function — available inside vi.mock factories
const { mockStoreLogin } = vi.hoisted(() => ({ mockStoreLogin: vi.fn() }))

// Mock the auth API
vi.mock('../api/authApi', () => ({
  authApi: {
    login: vi.fn(),
    getCurrentUser: vi.fn(),
  },
}))

// Mock the useAuth hook
vi.mock('../hooks/useAuth', () => ({
  useAuth: () => ({ isAuthenticated: false, isLoading: false }),
}))

// Mock zustand store
vi.mock('../store/authStore', () => ({
  useAuthStore: Object.assign(
    () => ({ login: mockStoreLogin, user: null, isAuthenticated: false }),
    { getState: () => ({ user: null }) }
  ),
  getRoleRedirectPath: (_role: string) => '/dashboard',
}))

const renderLogin = () => {
  return render(
    <BrowserRouter>
      <Login />
    </BrowserRouter>
  )
}

describe('Login Flow', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders login form', () => {
    renderLogin()

    expect(screen.getByLabelText(/email or username/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/^password$/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^sign in$/i })).toBeInTheDocument()
  })

  it('shows validation error for empty fields', async () => {
    renderLogin()

    const submitButton = screen.getByRole('button', { name: /^sign in$/i })
    fireEvent.click(submitButton)

    await waitFor(() => {
      expect(screen.getByText(/please enter both/i)).toBeInTheDocument()
    })
  })

  it('calls store login on form submission', async () => {
    mockStoreLogin.mockResolvedValue(undefined)

    renderLogin()

    const emailInput = screen.getByLabelText(/email or username/i)
    const passwordInput = screen.getByLabelText(/^password$/i)
    const submitButton = screen.getByRole('button', { name: /^sign in$/i })

    fireEvent.change(emailInput, { target: { value: 'test@example.com' } })
    fireEvent.change(passwordInput, { target: { value: 'password123' } })
    fireEvent.click(submitButton)

    await waitFor(() => {
      expect(mockStoreLogin).toHaveBeenCalledWith(
        'test@example.com',
        'password123'
      )
    })
  })

  it('shows error message on login failure', async () => {
    mockStoreLogin.mockRejectedValue({
      response: { data: { detail: 'Invalid credentials. Please try again.' } }
    })

    renderLogin()

    const emailInput = screen.getByLabelText(/email or username/i)
    const passwordInput = screen.getByLabelText(/^password$/i)
    const submitButton = screen.getByRole('button', { name: /^sign in$/i })

    fireEvent.change(emailInput, { target: { value: 'test@example.com' } })
    fireEvent.change(passwordInput, { target: { value: 'wrongpassword' } })
    fireEvent.click(submitButton)

    await waitFor(() => {
      expect(screen.getByText(/invalid credentials/i)).toBeInTheDocument()
    })
  })

  it('toggles password visibility', async () => {
    renderLogin()

    const passwordInput = screen.getByLabelText(/^password$/i) as HTMLInputElement
    const toggleBtn = screen.getByLabelText(/show password/i)

    expect(passwordInput.type).toBe('password')
    fireEvent.click(toggleBtn)

    await waitFor(() => {
      expect(screen.getByLabelText(/hide password/i)).toBeInTheDocument()
    })
  })

  it('renders remember me checkbox', () => {
    renderLogin()
    expect(screen.getByText(/remember me/i)).toBeInTheDocument()
  })

  it('renders forgot password link', () => {
    renderLogin()
    expect(screen.getByText(/forgot password\?/i)).toBeInTheDocument()
  })

  it('renders social login buttons', () => {
    renderLogin()
    expect(screen.getByLabelText(/sign in with google/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/sign in with github/i)).toBeInTheDocument()
  })
})

