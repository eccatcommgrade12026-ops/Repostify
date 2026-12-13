"use client";

import { useEffect, useState } from "react";
import { Star, X } from "lucide-react";
import { toast } from "sonner";

async function request(method: string, username?: string): Promise<string[]> {
  const query = username ? `?username=${encodeURIComponent(username)}` : "";
  const res = await fetch(`/api/favorites${query}`, {
    method,
    cache: "no-store",
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json?.error ?? "Request failed");
  return json.favorites as string[];
}

export function useFavorites() {
  // null = not loaded, or this build has no favorites (hosted web).
  const [favorites, setFavorites] = useState<string[] | null>(null);

  useEffect(() => {
    let active = true;
    request("GET")
      .then((list) => active && setFavorites(list))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  async function toggle(username: string) {
    try {
      const saved = favorites?.includes(username);
      setFavorites(await request(saved ? "DELETE" : "POST", username));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save");
    }
  }

  return { favorites, toggle };
}

export function FavoriteButton({
  username,
  saved,
  onToggle,
}: {
  username: string;
  saved: boolean;
  onToggle: (username: string) => void;
}) {
  const label = saved ? "Remove from favorites" : "Save to favorites";
  return (
    <button
      type="button"
      disabled={!username}
      onClick={() => onToggle(username)}
      aria-pressed={saved}
      aria-label={label}
      title={label}
      className="h-9 w-9 flex-none inline-flex items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-white/60 transition-colors hover:border-white/20 hover:text-white disabled:opacity-40 outline-none focus-visible:ring-2 focus-visible:ring-[#25f4ee]/60 cursor-pointer"
    >
      <Star
        className={`h-4 w-4 ${saved ? "fill-[#25f4ee] text-[#25f4ee]" : ""}`}
      />
    </button>
  );
}

export function FavoriteChips({
  favorites,
  disabled,
  onSelect,
  onRemove,
}: {
  favorites: string[];
  disabled: boolean;
  onSelect: (username: string) => void;
  onRemove: (username: string) => void;
}) {
  if (favorites.length === 0) return null;
  return (
    <ul aria-label="Favorites" className="mt-3 flex flex-wrap gap-2">
      {favorites.map((name) => (
        <li
          key={name}
          className="inline-flex h-8 items-center rounded-lg border border-white/10 bg-white/[0.04] text-[12.5px] text-white/75"
        >
          <button
            type="button"
            disabled={disabled}
            onClick={() => onSelect(name)}
            className="h-full rounded-l-lg pl-2.5 pr-1.5 hover:text-white disabled:opacity-50 cursor-pointer"
          >
            @{name}
          </button>
          <button
            type="button"
            onClick={() => onRemove(name)}
            aria-label={`Remove ${name} from favorites`}
            className="h-full rounded-r-lg pl-1 pr-2 text-white/35 hover:text-white cursor-pointer"
          >
            <X className="h-3 w-3" />
          </button>
        </li>
      ))}
    </ul>
  );
}
