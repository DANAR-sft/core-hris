import axios, { AxiosError } from 'axios'
import type { ProblemDetails } from '../types/api'

export const TOKEN_STORAGE_KEY = 'core_hris_token'
export const USER_STORAGE_KEY = 'core_hris_user'

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:5000',
  headers: {
    'Content-Type': 'application/json',
  },
})

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_STORAGE_KEY)
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

api.interceptors.response.use(
  (response) => response,
  (error: AxiosError<ProblemDetails>) => {
    const isLoginRequest = error.config?.url?.includes('/api/auth/login')
    if (error.response?.status === 401 && !isLoginRequest) {
      localStorage.removeItem(TOKEN_STORAGE_KEY)
      localStorage.removeItem(USER_STORAGE_KEY)
      window.dispatchEvent(new Event('corehris:unauthorized'))
    }
    return Promise.reject(error)
  },
)

export function getApiErrorMessage(error: unknown): string {
  if (axios.isAxiosError<ProblemDetails>(error)) {
    const data = error.response?.data

    if (data?.detail) {
      return data.detail
    }

    if (data?.errors) {
      const firstMessages = Object.values(data.errors).flat()
      if (firstMessages.length > 0) {
        return firstMessages[0]
      }
    }

    if (data?.title) {
      return data.title
    }

    if (!error.response) {
      return 'Tidak dapat terhubung ke server API. Pastikan backend sedang berjalan dan CORS sudah sesuai.'
    }
  }

  return 'Terjadi kesalahan tak terduga. Silakan coba lagi.'
}
