import { ApiError, apiClient } from '../../shared/api/client';
import { getAuthSession } from '../../shared/auth/session';

// The API client already adds the configured API prefix (default: /api).
// Paths here intentionally start at /v1 so /api/v1 is never duplicated.
const SIGNATURE_PATH = '/v1/uploads/cv/signature';
const EXTRACTIONS_PATH = '/v1/cv-extractions';
const CURRENT_EXTRACTION_PATH = '/v1/cv-extractions/current';

export const CV_FILE_EXTENSIONS = Object.freeze(['pdf', 'doc', 'docx']);
export const CV_MAX_FILE_SIZE = 10 * 1024 * 1024;
export const CV_CURRENT_QUERY_KEY = ['cv-extraction-current'];

const CV_STATUSES = new Set(['processing', 'ready', 'failed', 'confirmed', 'rejected', 'expired']);
const withAccount = () => ({ authenticated: getAuthSession()?.source === 'backend' });

export function getCvFileExtension(file) {
  const match = /\.([^.]+)$/.exec(String(file?.name ?? '').trim());
  return match ? match[1].toLowerCase() : '';
}

export function validateCvFile(file) {
  if (!file) return 'Choose a PDF, DOC or DOCX file to upload.';
  if (!Number.isFinite(file.size) || file.size <= 0) return 'The selected CV file is empty. Choose another file.';
  if (!CV_FILE_EXTENSIONS.includes(getCvFileExtension(file))) return 'Choose a PDF, DOC or DOCX file.';
  if (file.size > CV_MAX_FILE_SIZE) return 'Your CV must be 10 MB or smaller.';
  return '';
}

function invalidResponse(message) {
  return new ApiError(message, { code: 'INVALID_RESPONSE' });
}

export async function requestCvUploadSignature(fileExtension) {
  const extension = String(fileExtension ?? '').trim().toLowerCase();
  if (!CV_FILE_EXTENSIONS.includes(extension)) {
    throw new ApiError('Choose a PDF, DOC or DOCX file.', { code: 'VALIDATION_ERROR' });
  }
  const authorization = await apiClient(SIGNATURE_PATH, {
    ...withAccount(),
    method: 'POST',
    body: { fileExtension: extension },
  });
  if (!authorization || typeof authorization.uploadUrl !== 'string' || !authorization.uploadUrl
    || typeof authorization.apiKey !== 'string' || !authorization.apiKey
    || !authorization.parameters || typeof authorization.parameters !== 'object' || Array.isArray(authorization.parameters)) {
    throw invalidResponse('The CV upload service returned incomplete authorization data.');
  }
  return authorization;
}

export async function uploadCvDirect(file, authorization) {
  const form = new FormData();
  form.append('file', file);
  form.append('api_key', authorization.apiKey);
  for (const [key, value] of Object.entries(authorization.parameters)) {
    form.append(key, Array.isArray(value) ? value.join(',') : String(value));
  }

  let response;
  try {
    // Cloudinary accepts the signed multipart form directly. Never send the
    // DevAtlas bearer token or manually set the multipart boundary.
    response = await fetch(authorization.uploadUrl, { method: 'POST', body: form });
  } catch (cause) {
    throw new ApiError('CV upload failed. Check your connection and try again.', { code: 'CV_UPLOAD_FAILED', cause });
  }
  if (!response.ok) {
    throw new ApiError('CV upload failed. Request a fresh upload and try again.', {
      status: response.status, code: 'CV_UPLOAD_FAILED',
    });
  }

  let uploaded;
  try {
    uploaded = await response.json();
  } catch (cause) {
    throw new ApiError('Cloudinary returned an unreadable upload result.', { code: 'CV_UPLOAD_FAILED', cause });
  }
  // CV02 needs the signature from Cloudinary's upload response, not the
  // signature from CV01's authorization parameters.
  if (!uploaded || typeof uploaded.public_id !== 'string' || !uploaded.public_id.trim()
    || !Number.isInteger(uploaded.version) || uploaded.version <= 0
    || typeof uploaded.signature !== 'string' || !uploaded.signature) {
    throw new ApiError('Cloudinary returned an incomplete upload result.', { code: 'CV_UPLOAD_FAILED' });
  }
  return {
    publicId: uploaded.public_id,
    version: uploaded.version,
    signature: uploaded.signature,
  };
}

export async function finalizeCvUpload(proof) {
  if (!proof || typeof proof.publicId !== 'string' || !proof.publicId.trim()
    || !Number.isInteger(proof.version) || proof.version <= 0
    || typeof proof.signature !== 'string' || !proof.signature) {
    throw new ApiError('The upload proof is incomplete. Upload your CV again.', { code: 'VALIDATION_ERROR' });
  }
  const result = await apiClient(EXTRACTIONS_PATH, {
    ...withAccount(),
    method: 'POST',
    body: {
      publicId: proof.publicId.trim(),
      version: proof.version,
      signature: proof.signature,
    },
  });
  if (!result || typeof result.extractionId !== 'string' || !result.extractionId) {
    throw invalidResponse('The CV extraction service returned an unexpected response.');
  }
  return result;
}

function readCurrentExtractionResponse(data) {
  if (!data || !Object.hasOwn(data, 'extraction')) {
    throw invalidResponse('The CV extraction service returned an unexpected response.');
  }
  const { extraction } = data;
  if (extraction !== null && (typeof extraction !== 'object' || Array.isArray(extraction)
    || typeof extraction.extractionId !== 'string' || !CV_STATUSES.has(extraction.status))) {
    throw invalidResponse('The CV extraction service returned an unexpected response.');
  }
  return { extraction };
}

export async function getCurrentCvExtraction({ signal } = {}) {
  // CV03 takes no query parameters, body, extractionId or userId.
  return readCurrentExtractionResponse(await apiClient(CURRENT_EXTRACTION_PATH, { ...withAccount(), signal }));
}

export async function applyCvExtraction(extractionId, profileFields) {
  if (typeof extractionId !== 'string' || !extractionId.trim()) {
    throw new ApiError('The CV extraction is missing.', { code: 'VALIDATION_ERROR' });
  }
  const result = await apiClient(`${EXTRACTIONS_PATH}/${encodeURIComponent(extractionId.trim())}/apply`, {
    ...withAccount(),
    method: 'POST',
    body: profileFields,
  });
  if (!result || typeof result.extractionId !== 'string' || result.status !== 'confirmed'
    || !result.profile || typeof result.profile !== 'object' || Array.isArray(result.profile)) {
    throw invalidResponse('The CV extraction service returned an unexpected response.');
  }
  return result;
}
