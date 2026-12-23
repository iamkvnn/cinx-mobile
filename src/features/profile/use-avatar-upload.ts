import { useQueryClient } from "@tanstack/react-query";
import * as ImagePicker from "expo-image-picker";
import { useState } from "react";
import { currentProfileKey } from "@/features/auth";
import { PresignedUrlApi, UserApi } from "@/shared/api/endpoints/user-api";
import type { UserDto } from "@/shared/types";
import { haptic } from "@/shared/ui";
import { PROFILE_AVATAR_TYPES } from "@/shared/lib/upload-policy";
import { rootKeys } from "@/shared/query/keys";

/** The web's limit (cinx-web use-profile-editor): JPG, PNG or WebP, 1 MB. */
const MAX_BYTES = 1024 * 1024;
// the picker cannot resize, so a strong JPEG quality setting keeps a square crop under the limit
const QUALITY = 0.3;

export type AvatarState = { phase: "idle" | "uploading" | "saving"; progress: number; preview: string | null; error: "denied" | "failed" | "tooBig" | "format" | null };

/** PUTs the file to the signed URL with progress (fetch cannot report upload progress). */
function put(url: string, body: Blob, contentType: string, onProgress: (ratio: number) => void) {
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("Content-Type", contentType);
    xhr.setRequestHeader("x-amz-acl", "public-read");
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`upload ${xhr.status}`)));
    xhr.onerror = () => reject(new Error("upload network error"));
    xhr.send(body);
  });
}

/** Picks a square photo from the library, uploads it with the web's presigned flow and saves it on the profile. */
export function useAvatarUpload(user: UserDto) {
  const queryClient = useQueryClient();
  const [state, setState] = useState<AvatarState>({ phase: "idle", progress: 0, preview: null, error: null });
  const fail = (error: NonNullable<AvatarState["error"]>) => {
    haptic.error();
    setState({ phase: "idle", progress: 0, preview: null, error });
  };

  async function pick() {
    if (state.phase !== "idle") return;
    let result: ImagePicker.ImagePickerResult;
    try {
      result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsEditing: true, aspect: [1, 1], quality: QUALITY });
    } catch (error) {
      fail(/permission|denied/i.test(String(error)) ? "denied" : "failed");
      return;
    }
    const asset = result.canceled ? null : result.assets[0];
    if (!asset || !user.userId) return;

    setState({ phase: "uploading", progress: 0, preview: asset.uri, error: null });
    try {
      const blob = await (await fetch(asset.uri)).blob();
      if (blob.size > MAX_BYTES) return fail("tooBig");
      // Cropping may change the encoded format. Prefer the resulting blob.
      const mime = blob.type && blob.type !== "application/octet-stream" ? blob.type : asset.mimeType;
      const contentType = PROFILE_AVATAR_TYPES.find((type) => type === mime?.toLowerCase());
      if (!contentType) return fail("format");
      const extension = contentType === "image/jpeg" ? "jpg" : contentType.split("/")[1];
      const signed = (await PresignedUrlApi.getPresignedUrl({ fileName: `avatar.${extension}`, contentType })).data;
      if (!signed?.presignedUrl || !signed.fileKey) throw new Error("no signed url");
      await put(signed.presignedUrl, blob, contentType, (progress) => setState((s) => ({ ...s, progress })));

      setState((s) => ({ ...s, phase: "saving", progress: 1 }));
      const saved = (await UserApi.updateUser(user.userId, { name: user.name?.trim() || user.email || "cinx", avatarFileKey: signed.fileKey })).data;
      if (saved) queryClient.setQueryData(currentProfileKey, saved);
      await queryClient.invalidateQueries({ queryKey: currentProfileKey });
      void queryClient.invalidateQueries({ queryKey: rootKeys.reviews });
      haptic.success();
      setState({ phase: "idle", progress: 0, preview: null, error: null });
    } catch {
      fail("failed");
    }
  }

  return { state, pick };
}
