import type { components } from '../api/schema';
import { http } from '../api/client';

export type UserDto = components['schemas']['UserDto'];
export type SessionDto = components['schemas']['SessionDto'];
export type LoginRequest = components['schemas']['LoginRequest'];

export function AuthService() {
  return {
    async session() {
      return (await http.get<SessionDto>('/auth/session')).data;
    },
    async login(payload: LoginRequest) {
      return (await http.post<UserDto>('/auth/login', payload)).data;
    },
    async logout() {
      await http.post('/auth/logout');
    },
  };
}
