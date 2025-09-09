import { render, screen } from '@testing-library/react'
import { useSession } from 'next-auth/react'
import { PermissionGuard } from '@/components/PermissionGuard'

// Mock do next-auth
jest.mock('next-auth/react')
const mockUseSession = useSession as jest.MockedFunction<typeof useSession>

describe('PermissionGuard', () => {
  const TestComponent = () => <div>Protected Content</div>
  const FallbackComponent = () => <div>Access Denied</div>

  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('should render children when user has required permission', () => {
    mockUseSession.mockReturnValue({
      data: {
        user: {
          id: '1',
          email: 'admin@example.com',
          name: 'Admin User',
          permissions: ['users.read', 'users.create']
        }
      },
      status: 'authenticated'
    } as any)

    render(
      <PermissionGuard permission="users.read">
        <TestComponent />
      </PermissionGuard>
    )

    expect(screen.getByText('Protected Content')).toBeInTheDocument()
  })

  it('should not render children when user lacks required permission', () => {
    mockUseSession.mockReturnValue({
      data: {
        user: {
          id: '1',
          email: 'user@example.com',
          name: 'Regular User',
          permissions: ['dashboard.read']
        }
      },
      status: 'authenticated'
    } as any)

    render(
      <PermissionGuard permission="users.read">
        <TestComponent />
      </PermissionGuard>
    )

    expect(screen.queryByText('Protected Content')).not.toBeInTheDocument()
  })

  it('should render fallback when provided and user lacks permission', () => {
    mockUseSession.mockReturnValue({
      data: {
        user: {
          id: '1',
          email: 'user@example.com',
          name: 'Regular User',
          permissions: ['dashboard.read']
        }
      },
      status: 'authenticated'
    } as any)

    render(
      <PermissionGuard permission="users.read" fallback={<FallbackComponent />}>
        <TestComponent />
      </PermissionGuard>
    )

    expect(screen.getByText('Access Denied')).toBeInTheDocument()
    expect(screen.queryByText('Protected Content')).not.toBeInTheDocument()
  })

  it('should not render children when user is not authenticated', () => {
    mockUseSession.mockReturnValue({
      data: null,
      status: 'unauthenticated'
    } as any)

    render(
      <PermissionGuard permission="users.read">
        <TestComponent />
      </PermissionGuard>
    )

    expect(screen.queryByText('Protected Content')).not.toBeInTheDocument()
  })

  it('should not render children when session is loading', () => {
    mockUseSession.mockReturnValue({
      data: null,
      status: 'loading'
    } as any)

    render(
      <PermissionGuard permission="users.read">
        <TestComponent />
      </PermissionGuard>
    )

    expect(screen.queryByText('Protected Content')).not.toBeInTheDocument()
  })

  it('should work with anyPermission prop', () => {
    mockUseSession.mockReturnValue({
      data: {
        user: {
          id: '1',
          email: 'user@example.com',
          name: 'Regular User',
          permissions: ['dashboard.read']
        }
      },
      status: 'authenticated'
    } as any)

    render(
      <PermissionGuard anyPermission={['users.read', 'dashboard.read']}>
        <TestComponent />
      </PermissionGuard>
    )

    expect(screen.getByText('Protected Content')).toBeInTheDocument()
  })

  it('should work with allPermissions prop', () => {
    mockUseSession.mockReturnValue({
      data: {
        user: {
          id: '1',
          email: 'admin@example.com',
          name: 'Admin User',
          permissions: ['users.read', 'users.create', 'dashboard.read']
        }
      },
      status: 'authenticated'
    } as any)

    render(
      <PermissionGuard allPermissions={['users.read', 'dashboard.read']}>
        <TestComponent />
      </PermissionGuard>
    )

    expect(screen.getByText('Protected Content')).toBeInTheDocument()
  })

  it('should not render when user lacks all required permissions', () => {
    mockUseSession.mockReturnValue({
      data: {
        user: {
          id: '1',
          email: 'user@example.com',
          name: 'Regular User',
          permissions: ['dashboard.read']
        }
      },
      status: 'authenticated'
    } as any)

    render(
      <PermissionGuard allPermissions={['users.read', 'users.create']}>
        <TestComponent />
      </PermissionGuard>
    )

    expect(screen.queryByText('Protected Content')).not.toBeInTheDocument()
  })
})