import { ROLES } from '../config/constants';

export type UserRole = typeof ROLES[keyof typeof ROLES];

export interface User {
  id: string;
  email: string;
  name: string;
  role: UserRole;
}

export interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
}
