import { axiosForBackend } from '@lark-apaas/client-toolkit/utils/getAxiosForBackend';

import type {
  CloneS2SVoiceRequest,
  CloneS2SVoiceResponse,
  CreateAvatarLiveRequest,
  CreateAvatarLiveResponse,
  CreateS2SActionLibraryRequest,
  CreateS2SActionRequest,
  CreateS2SReferenceAssetRequest,
  CreateS2SPersonaRequest,
  CreateS2SSessionRequest,
  CreateS2SSessionResponse,
  DeleteS2SActionLibraryResponse,
  DeleteS2SActionResponse,
  DeleteS2SReferenceAssetResponse,
  DeleteS2SPersonaResponse,
  ImportS2SActionsRequest,
  ImportS2SActionsResponse,
  QwenSdpResponse,
  S2SAction,
  S2SActionLibrary,
  S2SActionLibraryListResponse,
  S2SActionListResponse,
  S2SAvatarListResponse,
  S2SConfigView,
  S2SLlmChatRequest,
  S2SLlmChatResponse,
  S2SReferenceAsset,
  S2SReferenceAssetDataResponse,
  S2SReferenceAssetListResponse,
  S2SPersona,
  S2SPersonaListResponse,
  S2SSessionDetail,
  S2SSessionListResponse,
  S2STestRequest,
  S2STestResult,
  S2STtsSynthesizeRequest,
  S2STtsSynthesizeResponse,
  S2SVoiceListResponse,
  UpdateS2SActionEvaluationRequest,
  UpdateS2SActionLibraryRequest,
  UpdateS2SActionRequest,
  UpdateS2SConfigRequest,
  UpdateS2SPersonaRequest,
  UpdateS2SSessionRequest,
} from '@shared/api.interface';

type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

async function request<T>(
  method: HttpMethod,
  url: string,
  data?: unknown,
  config?: { signal?: AbortSignal },
): Promise<T> {
  const response = await axiosForBackend({ url, method, data, ...config });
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

  chatLlm: (
    payload: S2SLlmChatRequest,
    signal?: AbortSignal,
  ): Promise<S2SLlmChatResponse> =>
    request('POST', '/api/s2s/llm/chat', payload, signal ? { signal } : undefined),

  synthesizeTts: (
    payload: S2STtsSynthesizeRequest,
  ): Promise<S2STtsSynthesizeResponse> =>
    request('POST', '/api/s2s/tts/synthesize', payload),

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

  listActionLibraries: (): Promise<S2SActionLibraryListResponse> =>
    request('GET', '/api/s2s/action-libraries'),

  createActionLibrary: (
    payload: CreateS2SActionLibraryRequest,
  ): Promise<S2SActionLibrary> =>
    request('POST', '/api/s2s/action-libraries', payload),

  updateActionLibrary: (
    libraryId: string,
    payload: UpdateS2SActionLibraryRequest,
  ): Promise<S2SActionLibrary> =>
    request('PATCH', `/api/s2s/action-libraries/${libraryId}`, payload),

  deleteActionLibrary: (
    libraryId: string,
  ): Promise<DeleteS2SActionLibraryResponse> =>
    request('DELETE', `/api/s2s/action-libraries/${libraryId}`),

  listActions: (libraryId: string): Promise<S2SActionListResponse> =>
    request('GET', `/api/s2s/action-libraries/${libraryId}/actions`),

  listReferenceAssets: (): Promise<S2SReferenceAssetListResponse> =>
    request('GET', '/api/s2s/reference-images'),

  createReferenceAsset: (
    payload: CreateS2SReferenceAssetRequest,
  ): Promise<S2SReferenceAsset> =>
    request('POST', '/api/s2s/reference-images', payload),

  deleteReferenceAsset: (
    id: string,
  ): Promise<DeleteS2SReferenceAssetResponse> =>
    request('DELETE', `/api/s2s/reference-images/${id}`),

  getReferenceAssetData: (
    id: string,
  ): Promise<S2SReferenceAssetDataResponse> =>
    request('GET', `/api/s2s/reference-images/${id}/data`),

  createAction: (
    libraryId: string,
    payload: CreateS2SActionRequest,
  ): Promise<S2SAction> =>
    request('POST', `/api/s2s/action-libraries/${libraryId}/actions`, payload),

  updateAction: (
    libraryId: string,
    actionId: string,
    payload: UpdateS2SActionRequest,
  ): Promise<S2SAction> =>
    request(
      'PATCH',
      `/api/s2s/action-libraries/${libraryId}/actions/${actionId}`,
      payload,
    ),

  deleteAction: (
    libraryId: string,
    actionId: string,
  ): Promise<DeleteS2SActionResponse> =>
    request(
      'DELETE',
      `/api/s2s/action-libraries/${libraryId}/actions/${actionId}`,
    ),

  updateActionEvaluation: (
    libraryId: string,
    actionId: string,
    payload: UpdateS2SActionEvaluationRequest,
  ): Promise<S2SAction> =>
    request(
      'PATCH',
      `/api/s2s/action-libraries/${libraryId}/actions/${actionId}/evaluation`,
      payload,
    ),

  importActions: (
    libraryId: string,
    payload: ImportS2SActionsRequest,
  ): Promise<ImportS2SActionsResponse> =>
    request(
      'POST',
      `/api/s2s/action-libraries/${libraryId}/actions/import`,
      payload,
    ),

  createAvatarLive: (
    payload: CreateAvatarLiveRequest,
  ): Promise<CreateAvatarLiveResponse> =>
    request('POST', '/api/s2s/avatar-live', payload),
};
