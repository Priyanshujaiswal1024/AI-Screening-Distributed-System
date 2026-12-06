import { api, endpoints } from '../../../shared/api/axios'

export const jobsApi = {

    getByRecruiter: (recruiterId) =>
        api.get(endpoints.jobs.byRecruiter(recruiterId)),

    getById: (id) =>
        api.get(endpoints.jobs.byId(id)),

    create: (data) =>
        api.post(endpoints.jobs.create, data),

    update: (id, data) =>
        api.put(endpoints.jobs.byId(id), data),

    delete: (id) =>
        api.delete(endpoints.jobs.byId(id)),
}
