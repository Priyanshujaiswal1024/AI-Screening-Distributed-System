import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export const useAuthStore = create(
    persist(
        (set) => ({
            token:           null,
            userId:          null,
            recruiterId:     null,
            email:           null,
            fullName:        null,
            role:            null,
            isAuthenticated: false,

            login: ({ accessToken, userId, role, email, fullName, recruiterId }) => {
                set({
                    token:           accessToken,
                    userId:          userId,
                    recruiterId:     recruiterId ?? userId,
                    email:           email,
                    fullName:        fullName || null,
                    role:            role,
                    isAuthenticated: true,
                })
            },

            logout: () => set({
                token:           null,
                userId:          null,
                recruiterId:     null,
                email:           null,
                fullName:        null,
                role:            null,
                isAuthenticated: false,
            }),

            updateEmail: (email) => set({ email }),
            setFullName: (fullName) => set({ fullName }),
        }),
        {
            name: 'tip-auth',
            partialize: (state) => ({
                token:           state.token,
                userId:          state.userId,
                recruiterId:     state.recruiterId,
                email:           state.email,
                role:            state.role,
                isAuthenticated: state.isAuthenticated,
            }),
        }
    )
)
