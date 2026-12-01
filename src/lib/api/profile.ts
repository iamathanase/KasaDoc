import { apiFetch } from "./client";

export interface ProfileData {
  displayName: string;
  email: string;
}

export function getProfile() {
  return apiFetch<ProfileData>("/api/profile", { method: "GET" });
}

export function saveProfile(displayName: string) {
  return apiFetch<{ displayName: string }>("/api/profile", {
    method: "POST",
    body: JSON.stringify({ displayName }),
  });
}
