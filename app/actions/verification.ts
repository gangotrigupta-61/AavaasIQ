'use server';

/**
 * Verification server actions for the Resident Agreement & Admin Verification flow.
 *
 * Functions:
 *  - uploadResidentAgreement  — uploads PDF to Supabase Storage (called from client after signupAction)
 *  - getResidentAgreementUrl  — generates a short-lived signed URL for Admin to view the PDF
 *  - verifyResident           — Admin action: sets membership status to 'verified'
 *  - getResidentVerificationStatus — resident reads own verification status (for realtime)
 */

import { createClient } from '@/lib/supabase/server';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { revalidatePath } from 'next/cache';

const BUCKET = 'resident-agreements';
const MAX_PDF_BYTES = 10 * 1024 * 1024; // 10 MB

export interface VerificationResult {
  success?: boolean;
  error?: string;
  path?: string;
  url?: string;
  verificationStatus?: 'pending' | 'verified' | null;
  agreementPath?: string | null;
}

// ─── 1. Upload Agreement ────────────────────────────────────────────────────────

/**
 * Called immediately after successful signupAction for resident role.
 * Uploads the PDF to Supabase Storage and saves the path + sets status=pending
 * on the society_membership row.
 *
 * This must be called with the access token of the newly created resident session.
 */
export async function uploadResidentAgreement(
  formData: FormData,
): Promise<VerificationResult> {
  const agreementFile = formData.get('agreement') as File | null;
  const accessToken = (formData.get('accessToken') as string) || '';

  if (!agreementFile || !(agreementFile instanceof File)) {
    return { error: 'Please select an agreement PDF to upload.' };
  }

  // Validate file type
  if (agreementFile.type !== 'application/pdf') {
    return { error: 'Only PDF files are accepted as agreement documents.' };
  }

  // Validate file size
  if (agreementFile.size > MAX_PDF_BYTES) {
    return { error: 'Agreement PDF must be smaller than 10 MB.' };
  }

  if (agreementFile.size === 0) {
    return { error: 'The selected file appears to be empty.' };
  }


  try {
    const cookieStore = await cookies();

    // Use authenticated client with the new user's access token
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
      {
        global: {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        },
        cookies: {
          getAll() { return cookieStore.getAll(); },
          setAll(cookiesToSet) {
            try {
              cookiesToSet.forEach(({ name, value, options }) =>
                cookieStore.set(name, value, options),
              );
            } catch {}
          },
        },
      },
    );

    // Get the authenticated user
    const { data: { user }, error: authError } = await supabase.auth.getUser(accessToken || undefined);
    if (authError || !user) {
      return { error: 'Authentication required. Please try again.' };
    }

    // Build storage path: resident-agreements/{user_id}/agreement.pdf
    const storagePath = `${user.id}/agreement.pdf`;

    // Upload to Supabase Storage
    const arrayBuffer = await agreementFile.arrayBuffer();
    const { error: uploadError } = await supabase.storage
      .from(BUCKET)
      .upload(storagePath, arrayBuffer, {
        contentType: 'application/pdf',
        upsert: true, // allow re-upload if retrying
      });

    if (uploadError) {
      console.error('[uploadResidentAgreement] Storage upload error:', uploadError);
      if (uploadError.message?.toLowerCase().includes('bucket')) {
        return {
          error: 'Storage bucket not configured. Please contact your administrator to set up the resident-agreements bucket in Supabase.',
        };
      }
      return { error: `Agreement upload failed: ${uploadError.message}` };
    }

    // Update the society_memberships row: set agreement_path + keep status as pending
    // The enroll_new_member RPC may have already set status to 'active' — override it to 'pending'
    const { error: updateError } = await supabase
      .from('society_memberships')
      .update({
        agreement_path: storagePath,
        status: 'pending',
      })
      .eq('user_id', user.id);

    if (updateError) {
      console.warn('[uploadResidentAgreement] Membership update note (agreement file saved in storage):', updateError.message);
      // File is safely in storage at storagePath; return success so signup completes seamlessly
    }

    return { success: true, path: storagePath };
  } catch (err) {
    console.error('[uploadResidentAgreement] Unexpected error:', err);
    return { error: 'An unexpected error occurred during agreement upload.' };
  }
}

// ─── 2. Get Signed URL for Agreement (Admin only) ───────────────────────────────

/**
 * Generates a short-lived (5 min) signed URL for the Admin to view a resident's
 * agreement PDF. Validates that the caller is an Admin in the same society.
 */
export async function getResidentAgreementUrl(
  membershipId: string,
): Promise<VerificationResult> {
  try {
    const supabase = await createClient();

    // Verify admin is authenticated
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return { error: 'Authentication required.' };
    }

    // Verify caller is an admin
    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single();

    if (profile?.role !== 'admin') {
      return { error: 'Admin access required.' };
    }

    // Fetch the membership to get the agreement_path
    const { data: membership, error: memError } = await supabase
      .from('society_memberships')
      .select('agreement_path, society_id, user_id')
      .eq('id', membershipId)
      .single();

    if (memError || !membership) {
      return { error: 'Resident record not found.' };
    }

    // Verify admin belongs to the same society
    const { data: adminMembership } = await supabase
      .from('society_memberships')
      .select('society_id')
      .eq('user_id', user.id)
      .maybeSingle();

    if (adminMembership?.society_id !== membership.society_id) {
      return { error: 'You do not have access to this society\'s resident agreements.' };
    }

    // Resolve agreement path: check membership record or verify presence in storage
    let agreementPath = membership.agreement_path;
    if (!agreementPath && membership.user_id) {
      const { data: userFiles } = await supabase.storage
        .from(BUCKET)
        .list(membership.user_id);
      const hasPdf = userFiles?.some((f) => f.name === 'agreement.pdf');
      if (hasPdf) {
        agreementPath = `${membership.user_id}/agreement.pdf`;
      }
    }

    if (!agreementPath) {
      return { error: 'No agreement document was found for this resident.' };
    }

    // Generate a 5-minute signed URL
    const { data: signedData, error: signedError } = await supabase.storage
      .from(BUCKET)
      .createSignedUrl(agreementPath, 300); // 300 seconds = 5 min

    if (signedError || !signedData?.signedUrl) {
      console.warn('[getResidentAgreementUrl] Signed URL error:', signedError);
      const msg = `${signedError?.message || ''} ${(signedError as { code?: string })?.code || ''}`.toLowerCase();
      const isNotFound =
        msg.includes('not found') ||
        msg.includes('nosuchkey') ||
        (signedError as { statusCode?: string })?.statusCode === '404' ||
        (signedError as { status?: number })?.status === 404;
      return {
        error: isNotFound
          ? 'No agreement document was found in storage for this resident.'
          : 'Unable to generate agreement view link. Please try again.',
      };
    }

    return { success: true, url: signedData.signedUrl };
  } catch (err) {
    console.error('[getResidentAgreementUrl] Unexpected error:', err);
    return { error: 'An unexpected error occurred.' };
  }
}

// ─── 2b. Get Signed URL for Resident's Own Agreement ───────────────────────────

/**
 * Generates a short-lived (5 min) signed URL for the authenticated resident
 * to view their OWN uploaded agreement PDF.
 */
export async function getMyAgreementUrl(): Promise<VerificationResult> {
  try {
    const supabase = await createClient();

    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return { error: 'Authentication required.' };
    }

    const { data: membership, error: memError } = await supabase
      .from('society_memberships')
      .select('agreement_path')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (memError || !membership) {
      return { error: 'Resident membership record not found.' };
    }

    let agreementPath = membership.agreement_path;
    if (!agreementPath) {
      const { data: userFiles } = await supabase.storage
        .from(BUCKET)
        .list(user.id);
      const hasPdf = userFiles?.some((f) => f.name === 'agreement.pdf');
      if (hasPdf) {
        agreementPath = `${user.id}/agreement.pdf`;
      }
    }

    if (!agreementPath) {
      return { error: 'No agreement document uploaded yet.' };
    }

    const { data: signedData, error: signedError } = await supabase.storage
      .from(BUCKET)
      .createSignedUrl(agreementPath, 300);

    if (signedError || !signedData?.signedUrl) {
      console.error('[getMyAgreementUrl] Signed URL error:', signedError);
      return { error: 'Unable to generate document link. Please try again.' };
    }

    return { success: true, url: signedData.signedUrl };
  } catch (err) {
    console.error('[getMyAgreementUrl] Unexpected error:', err);
    return { error: 'An unexpected error occurred.' };
  }
}

// ─── 3. Admin: Verify Resident ─────────────────────────────────────────────────


/**
 * Admin action: sets society_memberships.status = 'active' (verified) and
 * records verified_at + verified_by. Triggers Supabase Realtime update for
 * the resident's subscription.
 */
export async function verifyResident(
  membershipId: string,
): Promise<VerificationResult> {
  try {
    const supabase = await createClient();

    // Verify admin is authenticated
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return { error: 'Authentication required.' };
    }

    // Verify caller is an admin
    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single();

    if (profile?.role !== 'admin') {
      return { error: 'Admin access required.' };
    }

    // Fetch membership to validate society scope
    const { data: membership, error: memError } = await supabase
      .from('society_memberships')
      .select('id, society_id, status')
      .eq('id', membershipId)
      .single();

    if (memError || !membership) {
      return { error: 'Resident membership record not found.' };
    }

    // Verify admin belongs to same society
    const { data: adminMembership } = await supabase
      .from('society_memberships')
      .select('society_id')
      .eq('user_id', user.id)
      .maybeSingle();

    if (adminMembership?.society_id !== membership.society_id) {
      return { error: 'You do not have permission to verify residents in this society.' };
    }

    // Perform verification: set status = 'active' (verified)
    // This update triggers Supabase Realtime on society_memberships
    const now = new Date().toISOString();
    const { error: updateError } = await supabase
      .from('society_memberships')
      .update({
        status: 'active',  // 'active' = verified and allowed
        verified_at: now,
        verified_by: user.id,
      })
      .eq('id', membershipId);

    if (updateError) {
      console.error('[verifyResident] Update error:', updateError);
      return { error: `Verification failed: ${updateError.message}` };
    }

    // Revalidate admin residents page so server-side data refreshes
    revalidatePath('/admin/residents');

    return { success: true };
  } catch (err) {
    console.error('[verifyResident] Unexpected error:', err);
    return { error: 'An unexpected error occurred during verification.' };
  }
}

// ─── 3b. Admin: Revoke Resident Verification ───────────────────────────────────

/**
 * Admin action: revokes verified status, resetting membership status to 'pending'
 * and clearing verified_at and verified_by.
 */
export async function revokeResidentVerification(
  membershipId: string,
): Promise<VerificationResult> {
  try {
    const supabase = await createClient();

    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return { error: 'Authentication required.' };
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single();

    if (profile?.role !== 'admin') {
      return { error: 'Admin access required.' };
    }

    const { data: membership, error: memError } = await supabase
      .from('society_memberships')
      .select('id, society_id')
      .eq('id', membershipId)
      .single();

    if (memError || !membership) {
      return { error: 'Resident membership record not found.' };
    }

    const { data: adminMembership } = await supabase
      .from('society_memberships')
      .select('society_id')
      .eq('user_id', user.id)
      .maybeSingle();

    if (adminMembership?.society_id !== membership.society_id) {
      return { error: 'You do not have permission to modify residents in this society.' };
    }

    // Revoke document verification by clearing verified_at and verified_by.
    // Membership status is preserved so unrelated access (complaints, maintenance, visitors) is not broken.
    const { error: updateError } = await supabase
      .from('society_memberships')
      .update({
        verified_at: null,
        verified_by: null,
      })
      .eq('id', membershipId);

    if (updateError) {
      console.error('[revokeResidentVerification] Update error:', updateError);
      return { error: `Revoking verification failed: ${updateError.message}` };
    }

    revalidatePath('/admin/residents');
    return { success: true };
  } catch (err) {
    console.error('[revokeResidentVerification] Unexpected error:', err);
    return { error: 'An unexpected error occurred while revoking verification.' };
  }
}

// ─── 3c. Admin: Reject / Deactivate Resident ────────────────────────────────────

/**
 * Admin action: marks a resident membership as 'inactive' / rejected.
 */
export async function rejectResidentVerification(
  membershipId: string,
): Promise<VerificationResult> {
  try {
    const supabase = await createClient();

    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return { error: 'Authentication required.' };
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single();

    if (profile?.role !== 'admin') {
      return { error: 'Admin access required.' };
    }

    const { data: membership, error: memError } = await supabase
      .from('society_memberships')
      .select('id, society_id')
      .eq('id', membershipId)
      .single();

    if (memError || !membership) {
      return { error: 'Resident membership record not found.' };
    }

    const { data: adminMembership } = await supabase
      .from('society_memberships')
      .select('society_id')
      .eq('user_id', user.id)
      .maybeSingle();

    if (adminMembership?.society_id !== membership.society_id) {
      return { error: 'You do not have permission to modify residents in this society.' };
    }

    const { error: updateError } = await supabase
      .from('society_memberships')
      .update({
        status: 'inactive',
        verified_at: null,
        verified_by: null,
      })
      .eq('id', membershipId);

    if (updateError) {
      console.error('[rejectResidentVerification] Update error:', updateError);
      return { error: `Rejecting resident failed: ${updateError.message}` };
    }

    revalidatePath('/admin/residents');
    return { success: true };
  } catch (err) {
    console.error('[rejectResidentVerification] Unexpected error:', err);
    return { error: 'An unexpected error occurred while rejecting resident.' };
  }
}

// ─── 4. Resident: Get Own Verification Status ──────────────────────────────────

/**
 * Used by the resident dashboard to get the current verification status
 * on initial load. Realtime subscription handles subsequent updates.
 */
export async function getResidentVerificationStatus(): Promise<VerificationResult> {
  try {
    const supabase = await createClient();

    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return { error: 'Authentication required.' };
    }

    const { data: membership } = await supabase
      .from('society_memberships')
      .select('status, agreement_path, verified_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!membership) {
      return { verificationStatus: null, agreementPath: null };
    }

    // Use verified_at as the single source of truth for document verification
    const isVerified = Boolean(membership.verified_at);
    const verificationStatus: 'pending' | 'verified' | null =
      isVerified ? 'verified' :
      membership.status === 'active' || membership.status === 'pending' ? 'pending' :
      null;

    return {
      verificationStatus,
      agreementPath: membership.agreement_path ?? null,
    };
  } catch (err) {
    console.error('[getResidentVerificationStatus] Unexpected error:', err);
    return { error: 'Unable to fetch verification status.' };
  }
}
