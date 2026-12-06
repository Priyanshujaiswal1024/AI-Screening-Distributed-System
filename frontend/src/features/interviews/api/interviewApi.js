import { api } from '../../../shared/api/axios'

export const interviewApi = {

    schedule: (data) =>
        api.post('/api/v1/interviews', data),

    scheduleBulk: (data) =>
        api.post('/api/v1/interviews/bulk', data),

    getMyInterviews: () =>
        api.get('/api/v1/interviews'),

    getByJob: (jobId) =>
        api.get(`/api/v1/interviews/job/${jobId}`),

    cancel: (id) =>
        api.delete(`/api/v1/interviews/${id}`),

    deletePermanent: (id) =>
        api.delete(`/api/v1/interviews/${id}/permanent`),
}
