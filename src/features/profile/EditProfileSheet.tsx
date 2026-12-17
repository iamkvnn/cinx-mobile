import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { KeyboardAvoidingView, ScrollView, View } from "react-native";
import { currentProfileKey } from "@/features/auth";
import { validate, type ProfileDraft } from "@/features/onboarding/data";
import { UserApi } from "@/shared/api/endpoints/user-api";
import type { UpdateProfileRequest, UserDto } from "@/shared/types";
import { Button, Sheet, Text } from "@/shared/ui";
import { TextField } from "./fields";

const draftOf = (user: UserDto): ProfileDraft => ({ name: user.name ?? "", phone: user.phoneNumber ?? "", gender: user.gender ?? null, bio: user.bio ?? "" });

/** The update body: the name always (the API requires it), the rest only when changed. */
function updateBody(user: UserDto, draft: ProfileDraft): UpdateProfileRequest {
  const body: UpdateProfileRequest = { name: draft.name.trim() };
  if (draft.phone.trim() !== (user.phoneNumber ?? "")) body.phoneNumber = draft.phone.trim();
  if (draft.gender && draft.gender !== user.gender) body.gender = draft.gender;
  if (draft.bio !== (user.bio ?? "")) body.bio = draft.bio;
  return body;
}

/** Saves one or more profile fields over the stored profile, then refreshes the cached profile. */
export function useProfileSave(user: UserDto, onSaved?: () => void) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (patch: Partial<ProfileDraft>) => {
      const draft = { ...draftOf(user), ...patch };
      const saved = (await UserApi.updateUser(user.userId!, updateBody(user, draft))).data;
      return saved ?? { ...user, name: draft.name.trim(), phoneNumber: draft.phone.trim(), gender: draft.gender ?? user.gender, bio: draft.bio };
    },
    onSuccess: (saved) => {
      queryClient.setQueryData(currentProfileKey, saved);
      onSaved?.();
    },
  });
}

export type EditableField = "name" | "phone" | "bio";

const KEYBOARD = { name: "default", phone: "phone-pad", bio: "default" } as const;
const FIELD: Record<EditableField, keyof ProfileDraft> = { name: "name", phone: "phone", bio: "bio" };

/** One profile field in a sheet: name, phone or bio. The email is read-only and the photo is edited in the header. */
export function EditProfileSheet({ user, field, open, onClose }: { user: UserDto; field: EditableField; open: boolean; onClose: () => void }) {
  const { t } = useTranslation("profile");
  const [value, setValue] = useState(draftOf(user)[FIELD[field]] ?? "");
  const [attempted, setAttempted] = useState(false);
  const save = useProfileSave(user, onClose);
  const draft = { ...draftOf(user), [FIELD[field]]: value };
  const found = attempted ? validate(draft) : {};
  const error = field === "name" && found.name ? t("form.errors.name") : field === "phone" && found.phone ? t("form.errors.phone") : undefined;

  // each opening starts from the stored value, not from an abandoned edit
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setValue(draftOf(user)[FIELD[field]] ?? "");
      setAttempted(false);
    }
  }

  function submit() {
    setAttempted(true);
    const errors = validate(draft);
    if (field === "name" ? errors.name : field === "phone" ? errors.phone : false) return;
    save.mutate({ [FIELD[field]]: value });
  }

  return (
    <Sheet open={open} onClose={onClose} title={t(`form.${field}`)}>
      <KeyboardAvoidingView behavior="padding">
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerClassName="gap-4 p-4">
          <TextField
            value={value}
            onChangeText={setValue}
            autoFocus
            multiline={field === "bio"}
            maxLength={field === "bio" ? 2000 : undefined}
            keyboardType={KEYBOARD[field]}
            autoComplete={field === "name" ? "name" : field === "phone" ? "tel" : undefined}
            placeholder={field === "phone" ? t("form.phonePlaceholder") : field === "bio" ? t("form.bioPlaceholder") : undefined}
            error={error}
          />
          {field === "bio" ? <Text className="font-sans text-sm text-fg-subtle">{t("form.bioCount", { n: value.length })}</Text> : null}
          {attempted && save.isError ? (
            <View accessibilityRole="alert">
              <Text className="font-sans-semibold text-sm text-bad-strong">{t("form.saveFailed")}</Text>
            </View>
          ) : null}
          <Button variant="tactile" size="lg" label={save.isPending ? t("form.saving") : t("form.save")} loading={save.isPending} onPress={submit} />
        </ScrollView>
      </KeyboardAvoidingView>
    </Sheet>
  );
}
