"use client";

import { useRef, useState } from "react";
import { Camera } from "lucide-react";
import { ageText } from "@/lib/format";
import { changePetPhoto } from "@/lib/storage";
import type { Pet } from "@/lib/types";
import { useApp } from "./AppProvider";
import { PetAvatar } from "./PetAvatar";
import { ErrorText } from "./ui";

/** The dog's photo on the home screen; a tap adds or replaces it. */
export function PetPhoto({ pet }: { pet: Pet }) {
  const { refreshFamily } = useApp();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const details = [pet.breed, ageText(pet.birth_date)].filter(Boolean).join(" · ");

  const pick = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      await changePetPhoto(pet, file);
      await refreshFamily();
    } catch (e) {
      setError("העלאת התמונה נכשלה: " + (e as Error).message);
    }
    if (fileRef.current) fileRef.current.value = ""; // so picking the same file again still works
    setBusy(false);
  };

  return (
    <div className="mb-4 flex flex-col items-center gap-2 pt-2 text-center">
      <button
        type="button"
        onClick={() => fileRef.current?.click()}
        disabled={busy}
        aria-label={pet.photo_path ? "החלפת תמונה" : "הוספת תמונה"}
        className="relative disabled:opacity-60"
      >
        <PetAvatar path={pet.photo_path} size={128} className="shadow-sm ring-4 ring-surface" />
        <span className="absolute bottom-0 left-0 rounded-full bg-brand p-2 text-white shadow">
          <Camera size={16} />
        </span>
      </button>
      {busy ? (
        <span className="text-sm text-muted">מעלה…</span>
      ) : !pet.photo_path ? (
        <span className="text-sm font-medium text-brand">הוסיפו תמונה של {pet.name}</span>
      ) : (
        details && <span className="text-sm text-muted">{details}</span>
      )}
      <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => pick(e.target.files?.[0])} />
      <ErrorText>{error}</ErrorText>
    </div>
  );
}
