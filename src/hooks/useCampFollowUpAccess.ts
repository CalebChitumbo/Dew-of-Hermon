"use client";

import { useFeatureAccess } from "@/hooks/useFeatureAccess";
import { FOLLOW_UP_FEATURE_CALL } from "@/lib/camp-follow-ups";

export interface CampFollowUpAccess {
  loading: boolean;
  /** Can open the call list and log calls (camp admins always can). */
  canCall: boolean;
  /** Camp admin: assigns callers and reviews the answers. */
  canManage: boolean;
}

export function useCampFollowUpAccess(): CampFollowUpAccess {
  const { loading, can } = useFeatureAccess();
  const canManage = can("manage_camp_registrations");
  return {
    loading,
    canCall: canManage || can(FOLLOW_UP_FEATURE_CALL),
    canManage,
  };
}
