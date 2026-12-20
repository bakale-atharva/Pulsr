"use client";

import { useSyncExternalStore } from "react";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { todayIn } from "@/lib/dates";
import {
  browserTimeZone,
  defaultProfileForm,
  profileFormFromDoc,
  type ProfileFormValues,
} from "@/lib/profile-form";
import { ProfileForm, ProfileFormSkeleton } from "./profile-form";

const subscribe = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

export function ProfileEditor({
  redirectOnSave = false,
}: {
  redirectOnSave?: boolean;
}) {
  const profile = useQuery(api.profiles.get);
  const mounted = useSyncExternalStore(
    subscribe,
    getClientSnapshot,
    getServerSnapshot,
  );

  if (!mounted || profile === undefined) {
    return <ProfileFormSkeleton />;
  }

  let initial: ProfileFormValues | null = null;
  if (profile) {
    initial = profileFormFromDoc(profile);
  } else {
    const timeZone = browserTimeZone();
    initial = defaultProfileForm(todayIn(timeZone), timeZone);
  }

  return <ProfileForm initial={initial} redirectOnSave={redirectOnSave} />;
}
