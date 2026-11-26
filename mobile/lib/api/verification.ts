import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system';
import { supabase } from '@/lib/supabase/client';

export const BUCKET_NAME = 'resident-agreements';
export const MAX_PDF_BYTES = 10 * 1024 * 1024; // 10 MB

export interface VerificationResult {
  success?: boolean;
  error?: string;
  path?: string;
  url?: string;
}

// ─── Pure JS Base64 to Uint8Array decoder (runs everywhere without native bridges) ───
const B64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const B64_LOOKUP = new Uint8Array(256);
for (let i = 0; i < B64_CHARS.length; i++) {
  B64_LOOKUP[B64_CHARS.charCodeAt(i)] = i;
}

function decodeBase64ToUint8Array(base64: string): Uint8Array {
  const clean = base64.replace(/[^A-Za-z0-9+/=]/g, '');
  const len = clean.length;
  let bufferLength = Math.floor(len * 0.75);
  if (clean.endsWith('==')) bufferLength -= 2;
  else if (clean.endsWith('=')) bufferLength -= 1;
  const bytes = new Uint8Array(bufferLength);
  let p = 0;
  for (let i = 0; i < len; i += 4) {
    const b0 = B64_LOOKUP[clean.charCodeAt(i)];
    const b1 = B64_LOOKUP[clean.charCodeAt(i + 1)];
    const b2 = B64_LOOKUP[clean.charCodeAt(i + 2)];
    const b3 = B64_LOOKUP[clean.charCodeAt(i + 3)];
    bytes[p++] = (b0 << 2) | (b1 >> 4);
    if (clean[i + 2] !== '=') bytes[p++] = ((b1 & 15) << 4) | (b2 >> 2);
    if (clean[i + 3] !== '=') bytes[p++] = ((b2 & 3) << 6) | (b3 & 63);
  }
  return bytes;
}

/**
 * Uploads a resident agreement PDF to Supabase Storage and updates the society_memberships table.
 */
export async function uploadResidentAgreementFile(
  userId: string,
  file: {
    uri: string;
    name: string;
    size?: number;
    mimeType?: string;
  }
): Promise<VerificationResult> {
  if (!userId) {
    return { error: 'Authentication required. Resident user ID missing.' };
  }

  // 1. Validate file extension / mime type
  const isPdf =
    file.name.toLowerCase().endsWith('.pdf') ||
    file.mimeType?.toLowerCase() === 'application/pdf';

  if (!isPdf) {
    return { error: 'Only PDF files are accepted as agreement documents.' };
  }

  // 2. Validate file size if available
  if (file.size !== undefined && file.size > MAX_PDF_BYTES) {
    return { error: 'Agreement PDF must be smaller than 10 MB.' };
  }
  if (file.size !== undefined && file.size === 0) {
    return { error: 'The selected file appears to be empty.' };
  }

  try {
    const storagePath = `${userId}/agreement.pdf`;
    let fileBody: ArrayBuffer | Uint8Array;

    if (Platform.OS === 'web') {
      const resp = await fetch(file.uri);
      fileBody = await resp.arrayBuffer();
      if (fileBody.byteLength > MAX_PDF_BYTES) {
        return { error: 'Agreement PDF must be smaller than 10 MB.' };
      }
    } else {
      const base64 = await FileSystem.readAsStringAsync(file.uri, {
        encoding: FileSystem.EncodingType.Base64,
      });
      const decoded = decodeBase64ToUint8Array(base64);
      if (decoded.byteLength > MAX_PDF_BYTES) {
        return { error: 'Agreement PDF must be smaller than 10 MB.' };
      }
      fileBody = decoded;
    }

    // 3. Upload to Supabase Storage private bucket
    const { error: uploadError } = await supabase.storage
      .from(BUCKET_NAME)
      .upload(storagePath, fileBody, {
        contentType: 'application/pdf',
        upsert: true,
      });

    if (uploadError) {
      console.error('[uploadResidentAgreementFile] Storage upload error:', uploadError);
      return { error: `Agreement upload failed: ${uploadError.message}` };
    }

    // 4. Update society_memberships record
    const { error: updateError } = await supabase
      .from('society_memberships')
      .update({
        agreement_path: storagePath,
        status: 'pending',
      })
      .eq('user_id', userId);

    if (updateError) {
      console.warn('[uploadResidentAgreementFile] Membership update note:', updateError.message);
    }

    return { success: true, path: storagePath };
  } catch (err: unknown) {
    console.error('[uploadResidentAgreementFile] Unexpected error:', err);
    const message = err instanceof Error ? err.message : 'Upload failed. Please try again.';
    return { error: message };
  }
}

/**
 * Generates a short-lived signed URL (5 minutes) for the resident to view their own agreement.
 */
export async function getResidentAgreementUrl(
  pathOrUserId: string
): Promise<VerificationResult> {
  try {
    const storagePath = pathOrUserId.includes('/')
      ? pathOrUserId
      : `${pathOrUserId}/agreement.pdf`;

    const { data, error } = await supabase.storage
      .from(BUCKET_NAME)
      .createSignedUrl(storagePath, 300);

    if (error || !data?.signedUrl) {
      return { error: error?.message || 'Unable to generate document link.' };
    }

    return { success: true, url: data.signedUrl };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unexpected error.';
    return { error: message };
  }
}

/**
 * Admin action: Verifies a resident membership.
 */
export async function adminVerifyResidentMembership(
  membershipId: string,
  adminUserId: string
): Promise<VerificationResult> {
  try {
    const now = new Date().toISOString();
    const { error } = await supabase
      .from('society_memberships')
      .update({
        status: 'active',
        verified_at: now,
        verified_by: adminUserId,
      })
      .eq('id', membershipId);

    if (error) {
      return { error: `Verification failed: ${error.message}` };
    }

    return { success: true };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Verification failed.';
    return { error: message };
  }
}

/**
 * Admin action: Revokes verification for a resident.
 */
export async function adminRevokeResidentMembership(
  membershipId: string
): Promise<VerificationResult> {
  try {
    const { error } = await supabase
      .from('society_memberships')
      .update({
        verified_at: null,
        verified_by: null,
      })
      .eq('id', membershipId);

    if (error) {
      return { error: `Revocation failed: ${error.message}` };
    }

    return { success: true };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Revocation failed.';
    return { error: message };
  }
}

/**
 * Admin action: Rejects / deactivates a resident membership.
 */
export async function adminRejectResidentMembership(
  membershipId: string
): Promise<VerificationResult> {
  try {
    const { error } = await supabase
      .from('society_memberships')
      .update({
        status: 'inactive',
        verified_at: null,
        verified_by: null,
      })
      .eq('id', membershipId);

    if (error) {
      return { error: `Rejection failed: ${error.message}` };
    }

    return { success: true };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Rejection failed.';
    return { error: message };
  }
}
