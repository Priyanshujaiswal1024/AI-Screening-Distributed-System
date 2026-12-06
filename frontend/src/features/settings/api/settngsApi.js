import { api, endpoints } from '../../../shared/api/axios'

export const settingsApi = {
    getProfile:    (id)       => api.get(endpoints.userById(id)),
    getByEmail:    (email)    => api.get(endpoints.userByEmail(encodeURIComponent(email))),
    createProfile: (data)     => api.post(endpoints.users, data),
    updateProfile: (id, data) => api.put(endpoints.updateUser(id), data),
    getProfileWithFallback: async (userId, email) => {
        if (userId) {
            try {
                return await api.get(endpoints.userById(userId))
            } catch (err) {
                if (err.response?.status !== 404 || !email) throw err
            }
        }
        if (email) {
            return await api.get(endpoints.userByEmail(encodeURIComponent(email)))
        }
        return { data: null }
    },
}
