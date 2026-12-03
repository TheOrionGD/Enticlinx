import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { BrowserRouter } from 'react-router-dom'
import { NewNote } from '../pages/NewNote'

import { useNoteStore } from '../store/noteStore'

// Mock the note store
const mockAddNote = vi.fn()
const mockNavigate = vi.fn()

vi.mock('../store/noteStore', () => ({
  useNoteStore: vi.fn()
}))

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom')
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  }
})

const renderNewNote = () => {
  return render(
    <BrowserRouter>
      <NewNote />
    </BrowserRouter>
  )
}

describe('Note Creation UI', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(useNoteStore).mockReturnValue({
      addNote: mockAddNote,
      isLoading: false,
      error: null,
      clearError: vi.fn(),
    })
  })

  it('renders note creation form', () => {
    renderNewNote()

    expect(screen.getByLabelText(/record title/i)).toBeInTheDocument()
    expect(screen.getByPlaceholderText(/awaiting clinical narrative input/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /initialize extraction/i })).toBeInTheDocument()
  })

  it('shows character count', () => {
    renderNewNote()

    const textarea = screen.getByPlaceholderText(/awaiting clinical narrative input/i)
    expect(screen.getByText(/sequence length: 0 units/i)).toBeInTheDocument()

    fireEvent.change(textarea, { target: { value: 'Test content' } })
    expect(screen.getByText(/sequence length: 12 units/i)).toBeInTheDocument()
  })

  it('disables submit button when content is too short', () => {
    renderNewNote()

    const titleInput = screen.getByLabelText(/record title/i)
    const textarea = screen.getByPlaceholderText(/awaiting clinical narrative input/i)
    const submitButton = screen.getByRole('button', { name: /initialize extraction/i })

    fireEvent.change(titleInput, { target: { value: 'Test Title' } })
    fireEvent.change(textarea, { target: { value: 'Short' } })

    expect(submitButton).toBeDisabled()
  })

  it('enables submit button with valid input', () => {
    renderNewNote()

    const titleInput = screen.getByLabelText(/record title/i)
    const textarea = screen.getByPlaceholderText(/awaiting clinical narrative input/i)
    const submitButton = screen.getByRole('button', { name: /initialize extraction/i })

    fireEvent.change(titleInput, { target: { value: 'Test Title' } })
    fireEvent.change(textarea, { target: { value: 'This is a sufficiently long clinical narrative for testing purposes.' } })

    expect(submitButton).not.toBeDisabled()
  })

  it('calls addNote and navigates on successful submission', async () => {
    const mockNote = { id: '123', title: 'Test Title', content: 'Test content' }
    mockAddNote.mockResolvedValue(mockNote)

    renderNewNote()

    const titleInput = screen.getByLabelText(/record title/i)
    const textarea = screen.getByPlaceholderText(/awaiting clinical narrative input/i)
    const submitButton = screen.getByRole('button', { name: /initialize extraction/i })

    fireEvent.change(titleInput, { target: { value: 'Test Title' } })
    fireEvent.change(textarea, { target: { value: 'This is a sufficiently long clinical narrative for testing purposes.' } })
    fireEvent.click(submitButton)

    await waitFor(() => {
      expect(mockAddNote).toHaveBeenCalledWith(
        'Test Title', 
        'This is a sufficiently long clinical narrative for testing purposes.',
        undefined
      )
      expect(mockNavigate).toHaveBeenCalledWith('/notes/123')
    })
  })

  it('shows error message on submission failure', async () => {
    mockAddNote.mockRejectedValue(new Error('Failed to create note'))
    
    renderNewNote()

    // Simulate store error state update
    vi.mocked(useNoteStore).mockReturnValue({
      addNote: mockAddNote,
      isLoading: false,
      error: { message: 'Failed to create note' },
      clearError: vi.fn(),
    })

    const titleInput = screen.getByLabelText(/record title/i)
    const textarea = screen.getByPlaceholderText(/awaiting clinical narrative input/i)
    const submitButton = screen.getByRole('button', { name: /initialize extraction/i })

    fireEvent.change(titleInput, { target: { value: 'Test Title' } })
    fireEvent.change(textarea, { target: { value: 'This is a sufficiently long clinical narrative for testing purposes.' } })
    fireEvent.click(submitButton)

    await waitFor(() => {
      expect(screen.getByText(/ingestion failure/i)).toBeInTheDocument()
    })
  })
})
