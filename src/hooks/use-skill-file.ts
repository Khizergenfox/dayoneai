"use client";

import { useEffect, useState, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import { generateSkillFile } from "@/lib/skills/generator";
import { setUserId, hasApiKey } from "@/lib/crypto/key-manager";
import { PROVIDERS } from "@/lib/ai/providers";
import { getModelForTask } from "@/lib/ai/model-router";
import type { AIProvider } from "@/types/api";
import type { UserProfile, SkillFile } from "@/types/profile";

export function useSkillFile() {
  const [skillFile, setSkillFile] = useState<SkillFile | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);

    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setLoading(false);
      return;
    }

    setUserId(user.id);

    // Load profile
    const { data: profileData } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .single();

    if (profileData) {
      setProfile(profileData as UserProfile);
    }

    // Load skill file
    const { data: skillData } = await supabase
      .from("skill_files")
      .select("*")
      .eq("user_id", user.id)
      .order("version", { ascending: false })
      .limit(1)
      .single();

    if (skillData) {
      setSkillFile(skillData as SkillFile);
    }

    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  function canRegenerate(): { allowed: boolean; nextDate: string | null } {
    const lastRegen = localStorage.getItem("dayoneai_last_skill_regen");
    if (!lastRegen) return { allowed: true, nextDate: null };

    const lastDate = new Date(lastRegen);
    const cooldownMs = 7 * 24 * 60 * 60 * 1000; // 7 days
    const nextDate = new Date(lastDate.getTime() + cooldownMs);

    if (Date.now() >= nextDate.getTime()) return { allowed: true, nextDate: null };
    return { allowed: false, nextDate: nextDate.toLocaleDateString() };
  }

  async function generate() {
    if (!profile) return;

    const { allowed, nextDate } = canRegenerate();
    if (!allowed && skillFile) {
      setError(`Skill file can be regenerated after ${nextDate}. Edit manually instead.`);
      return;
    }

    setGenerating(true);
    setError(null);

    try {
      // Find configured provider
      const primaryProvider = localStorage.getItem("dayoneai_primary_provider") as AIProvider | null;
      let provider: AIProvider | null = primaryProvider;

      if (!provider || !hasApiKey(provider)) {
        for (const p of Object.keys(PROVIDERS) as AIProvider[]) {
          if (hasApiKey(p)) {
            provider = p;
            break;
          }
        }
      }

      if (!provider) {
        setError("No API key configured. Add one in Settings.");
        setGenerating(false);
        return;
      }

      const model = getModelForTask(provider, "skill_generation");
      const content = await generateSkillFile(profile, provider, model);

      // Save to Supabase
      const supabase = createClient();
      const newVersion = skillFile ? skillFile.version + 1 : 1;

      if (skillFile) {
        const { data, error: updateError } = await supabase
          .from("skill_files")
          .update({ content, version: newVersion })
          .eq("id", skillFile.id)
          .select()
          .single();

        if (updateError) throw updateError;
        setSkillFile(data as SkillFile);
      } else {
        const { data, error: insertError } = await supabase
          .from("skill_files")
          .insert({ user_id: profile.id, content, version: 1 })
          .select()
          .single();

        if (insertError) throw insertError;
        setSkillFile(data as SkillFile);
      }

      // Record regen timestamp for cooldown
      localStorage.setItem("dayoneai_last_skill_regen", new Date().toISOString());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to generate skill file");
    }

    setGenerating(false);
  }

  async function save(content: string) {
    if (!skillFile) return;
    const supabase = createClient();
    const { data, error: updateError } = await supabase
      .from("skill_files")
      .update({ content, version: skillFile.version + 1 })
      .eq("id", skillFile.id)
      .select()
      .single();

    if (updateError) {
      setError(updateError.message);
      return;
    }
    setSkillFile(data as SkillFile);
  }

  return { skillFile, profile, loading, generating, error, generate, save, reload: load, canRegenerate };
}
