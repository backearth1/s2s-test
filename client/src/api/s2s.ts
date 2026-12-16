import { axiosForBackend } from '@lark-apaas/client-toolkit/utils/getAxiosForBackend';

import type {
  CloneS2SVoiceRequest,
  CloneS2SVoiceResponse,
  CreateS2SPersonaRequest,
  CreateS2SSessionRequest,
  CreateS2SSessionResponse,
  DeleteS2SPersonaResponse,
  QwenSdpResponse,
  S2SAvatarListResponse,
  S2SConfigView,
  S2SPersona,
  S2SPersonaListResponse,
  S2SSessionDetail,
  S2SSessionListResponse,
  S2STestRequest,
  S2STestResult,
  S2SVoiceListResponse,
  UpdateS2SConfigRequest,
  UpdateS2SPersonaRequest,
  UpdateS2SSessionRequest,
} from '@shared/api.interface';

type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

async function request<T>(
  method: HttpMethod,
  url: string,
  data?: unknown,
): Promise<T> {
  const response = await axiosForBackend({ url, method, data });
  if (response.status === 403) {
    throw new Error('没有访问权限，请联系管理员开通');
  }
  return response.data as T;
}

export const s2sApi = {
  getConfig: (): Promise<S2SConfigView> => request('GET', '/api/s2s/config'),

  updateConfig: (payload: UpdateS2SConfigRequest): Promise<S2SConfigView> =>
    request('PUT', '/api/s2s/config', payload),

  testConfig: (payload: S2STestRequest): Promise<S2STestResult> =>
    request('POST', '/api/s2s/config/test', payload),

  listAvatars: (): Promise<S2SAvatarListResponse> =>
    request('GET', '/api/s2s/avatars'),

  listPersonas: (): Promise<S2SPersonaListResponse> =>
    request('GET', '/api/s2s/personas'),

  createPersona: (payload: CreateS2SPersonaRequest): Promise<S2SPersona> =>
    request('POST', '/api/s2s/personas', payload),

  updatePersona: (
    id: string,
    payload: UpdateS2SPersonaRequest,
  ): Promise<S2SPersona> =>
    request('PUT', `/api/s2s/personas/${id}`, payload),

  deletePersona: (id: string): Promise<DeleteS2SPersonaResponse> =>
    request('DELETE', `/api/s2s/personas/${id}`),

  listVoices: (): Promise<S2SVoiceListResponse> =>
    request('GET', '/api/s2s/voices'),

  cloneVoice: (
    payload: CloneS2SVoiceRequest,
  ): Promise<CloneS2SVoiceResponse> =>
    request('POST', '/api/s2s/voices/clone', payload),

  exchangeVoicePreviewSdp: (sdp: string): Promise<QwenSdpResponse> =>
    request('POST', '/api/s2s/voices/preview-sdp', { sdp }),

  createSession: (
    payload: CreateS2SSessionRequest,
  ): Promise<CreateS2SSessionResponse> =>
    request('POST', '/api/s2s/sessions', payload),

  exchangeSdp: (sessionId: string, sdp: string): Promise<QwenSdpResponse> =>
    request('POST', `/api/s2s/sessions/${sessionId}/qwen-sdp`, { sdp }),

  updateSession: (
    sessionId: string,
    payload: UpdateS2SSessionRequest,
  ): Promise<S2SSessionDetail> =>
    request('PATCH', `/api/s2s/sessions/${sessionId}`, payload),

  stopSession: (
    sessionId: string,
    payload: UpdateS2SSessionRequest,
  ): Promise<S2SSessionDetail> =>
    request('POST', `/api/s2s/sessions/${sessionId}/stop`, payload),

  listSessions: (params: {
    page: number;
    pageSize: number;
    status?: string;
  }): Promise<S2SSessionListResponse> =>
    request(
      'GET',
      `/api/s2s/sessions?page=${params.page}&pageSize=${params.pageSize}${
        params.status ? `&status=${params.status}` : ''
      }`,
    ),

  getSession: (sessionId: string): Promise<S2SSessionDetail> =>
    request('GET', `/api/s2s/sessions/${sessionId}`),
};
