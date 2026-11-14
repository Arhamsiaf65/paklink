"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getApiErrorMessage } from "@/lib/api-error";
import { notify } from "@/lib/notify";
import { useAuthStore } from "@/store/use-auth-store";
import {
  changePassword,
  fetchProfile,
  fetchSignedInDevices,
  signOutDevice,
  updateProfile,
  updateQuietHours,
  type PasswordChange,
  type QuietHours,
} from "@/services/profile.service";

const PROFILE_QUERY_KEY = ["profile"] as const;

export function useProfile() {
  return useQuery({ queryKey: PROFILE_QUERY_KEY, queryFn: fetchProfile });
}

/** Saves the display name and mirrors it into the signed-in user shown in the header. */
export function useUpdateProfile() {
  const queryClient = useQueryClient();
  const { user, setUser } = useAuthStore();
  return useMutation({
    mutationFn: updateProfile,
    onSuccess: (profile) => {
      queryClient.setQueryData(PROFILE_QUERY_KEY, profile);
      if (user) setUser({ ...user, displayName: profile.displayName });
      notify.success("Profile updated.");
    },
    onError: (error) => notify.error(getApiErrorMessage(error, "Failed to update profile.")),
  });
}

/** Sets (or, with null, turns off) the hours during which callers are asked to leave a message. */
export function useUpdateQuietHours() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (quietHours: QuietHours | null) => updateQuietHours(quietHours),
    onSuccess: (profile) => {
      queryClient.setQueryData(PROFILE_QUERY_KEY, profile);
      notify.success(profile.quietHoursStart === null ? "Quiet hours turned off." : "Quiet hours saved.");
    },
    onError: (error) => notify.error(getApiErrorMessage(error, "Failed to save quiet hours.")),
  });
}

export function useChangePassword() {
  return useMutation({
    mutationFn: (change: PasswordChange) => changePassword(change),
    onSuccess: () => notify.success("Password changed."),
    onError: (error) => notify.error(getApiErrorMessage(error, "Failed to change password.")),
  });
}

const DEVICES_QUERY_KEY = ["authSessions"] as const;

export function useSignedInDevices() {
  return useQuery({ queryKey: DEVICES_QUERY_KEY, queryFn: fetchSignedInDevices });
}

export function useSignOutDevice() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (sessionId: string) => signOutDevice(sessionId),
    onSuccess: () => {
      notify.success("Device signed out.");
      return queryClient.invalidateQueries({ queryKey: DEVICES_QUERY_KEY });
    },
    onError: (error) => notify.error(getApiErrorMessage(error, "Failed to sign the device out.")),
  });
}
